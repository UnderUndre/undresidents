import { randomUUID } from 'node:crypto'
import type { ZodType, ZodTypeDef } from 'zod'

import {
  applySandboxSessionHeaders,
  getOrCreateSandboxSessionFromRequest,
} from '../sandbox/session'
import { incrementBotBlocked, recordHttpMetric } from '../observability/metrics'
import { clientIpFrom, hashClientIp } from './clientIp'
import {
  getIdempotentResponse,
  isValidIdempotencyKey,
  saveIdempotentResponse,
} from './idempotency'
import { checkRateLimit, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS } from './rateLimiter'

export const HONEYPOT_FIELD = 'website'
export const MAX_BODY_BYTES = 32 * 1024

export interface GuardContext<T> {
  requestId: string
  route: string
  startedAt: number
  data: T
  sessionId: string
  sessionHash: string
  cookieValue: string
  isNewSession: boolean
  clientIp: string | null
  clientIpHash: string
  idempotencyKey: string | null
  idempotencyScope: string
}

export interface GuardSuccess<T> {
  ok: true
  ctx: GuardContext<T>
  respond: (status: number, body: unknown, extraHeaders?: Record<string, string>) => Response
}

export interface GuardFailure {
  ok: false
  response: Response
}

export type GuardResult<T> = GuardSuccess<T> | GuardFailure

/**
 * Exact 9-step middleware pipeline (plan.md §4):
 * 1. Content-Type Guard (JSON only; multipart/form-data -> immediate HTTP 415)
 * 2. Session Cookie Verification (HMAC-SHA256 sandboxSessionId)
 * 3. Idempotency-Key Lookup (UUIDv4, TTL 60s) BEFORE Rate Limit
 * 4. Honeypot Check (`website` non-empty -> HTTP 400 + bot_blocked)
 * 5. Rate Limit Check (clientIp: <= 5 POST/min -> HTTP 429 + Retry-After: 60)
 * 6. Zod Schema Validation (strict -> HTTP 400)
 */
export async function runMutatingGuard<T>(
  req: Request,
  options: {
    route: string
    schema: ZodType<T, ZodTypeDef, unknown>
    rateLimitScope?: string
    rateLimitMax?: number
    skipRateLimit?: boolean
  },
): Promise<GuardResult<T>> {
  const startedAt = Date.now()
  const requestId = randomUUID().slice(0, 12)
  const session = getOrCreateSandboxSessionFromRequest(req)

  const makeResponse = (
    status: number,
    body: unknown,
    errorCode?: string,
    extraHeaders?: Record<string, string>,
  ): Response => {
    const headers = new Headers({
      'Content-Type': 'application/json; charset=utf-8',
      'X-Request-Id': requestId,
      ...extraHeaders,
    })
    applySandboxSessionHeaders(headers, session, req)
    recordHttpMetric({
      requestId,
      route: options.route,
      statusCode: status,
      latencyMs: Date.now() - startedAt,
      sandboxSessionHash: session.sessionHash,
      errorCode,
    })
    return new Response(JSON.stringify(body), { status, headers })
  }

  // Step 1: Content-Type Guard (block multipart/form-data & binary uploads with HTTP 415)
  const contentType = (req.headers.get('content-type') || '').toLowerCase()
  if (!contentType.includes('application/json')) {
    return {
      ok: false,
      response: makeResponse(
        415,
        { error: 'FILE_UPLOAD_DISABLED_IN_DEMO' },
        'FILE_UPLOAD_DISABLED_IN_DEMO',
      ),
    }
  }

  // Step 2: Session already verified/issued above; extract client IP
  const clientIp = clientIpFrom(req)
  const clientIpHash = hashClientIp(clientIp)

  // Step 3: Idempotency-Key Lookup BEFORE Rate Limit (prevents EC-6 false positives)
  const rawIdempotencyKey = req.headers.get('idempotency-key')
  const idempotencyKey = isValidIdempotencyKey(rawIdempotencyKey) ? rawIdempotencyKey.trim() : null
  const idempotencyScope = `${options.route}:${session.sessionHash}:${clientIpHash}`

  if (idempotencyKey) {
    const cached = getIdempotentResponse(idempotencyScope, idempotencyKey)
    if (cached) {
      return {
        ok: false,
        response: makeResponse(cached.statusCode, cached.body, undefined, {
          'X-Idempotent-Replay': 'true',
        }),
      }
    }
  }

  // Parse body with 32 KB size limit (STRIDE DoS mitigation)
  let rawText: string
  try {
    rawText = await req.text()
  } catch {
    return {
      ok: false,
      response: makeResponse(400, { error: 'INVALID_JSON' }, 'INVALID_JSON'),
    }
  }

  if (Buffer.byteLength(rawText, 'utf-8') > MAX_BODY_BYTES) {
    return {
      ok: false,
      response: makeResponse(413, { error: 'PAYLOAD_TOO_LARGE' }, 'PAYLOAD_TOO_LARGE'),
    }
  }

  let parsedJson: Record<string, unknown>
  try {
    const candidate = JSON.parse(rawText)
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
      return {
        ok: false,
        response: makeResponse(400, { error: 'INVALID_JSON' }, 'INVALID_JSON'),
      }
    }
    parsedJson = candidate as Record<string, unknown>
  } catch {
    return {
      ok: false,
      response: makeResponse(400, { error: 'INVALID_JSON' }, 'INVALID_JSON'),
    }
  }

  // Step 4: Honeypot Check
  const honeypotValue = parsedJson[HONEYPOT_FIELD]
  if (typeof honeypotValue === 'string' && honeypotValue.trim().length > 0) {
    incrementBotBlocked(options.route)
    return {
      ok: false,
      response: makeResponse(400, { error: 'BOT_DETECTED' }, 'BOT_DETECTED'),
    }
  }

  // Step 5: Rate Limit Check (<= 5 POST/min per IP -> 429 + Retry-After: 60)
  if (!options.skipRateLimit) {
    const rateKey = `${options.rateLimitScope || 'post'}:${clientIp ?? 'null'}`
    const rl = checkRateLimit(
      rateKey,
      options.rateLimitMax ?? RATE_LIMIT_MAX,
      RATE_LIMIT_WINDOW_MS,
    )
    if (!rl.allowed) {
      return {
        ok: false,
        response: makeResponse(
          429,
          { error: 'RATE_LIMIT_EXCEEDED', retryAfterSec: 60 },
          'RATE_LIMIT_EXCEEDED',
          { 'Retry-After': '60' },
        ),
      }
    }
  }

  // Step 6: Zod Schema Validation
  const validated = options.schema.safeParse(parsedJson)
  if (!validated.success) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of validated.error.issues) {
      const pathKey = issue.path.length > 0 ? issue.path.join('.') : '_root'
      if (!fieldErrors[pathKey]) {
        fieldErrors[pathKey] = issue.message
      }
    }
    return {
      ok: false,
      response: makeResponse(
        400,
        { error: 'VALIDATION_ERROR', fields: fieldErrors },
        'VALIDATION_ERROR',
      ),
    }
  }

  const ctx: GuardContext<T> = {
    requestId,
    route: options.route,
    startedAt,
    data: validated.data,
    sessionId: session.sessionId,
    sessionHash: session.sessionHash,
    cookieValue: session.cookieValue,
    isNewSession: session.isNew,
    clientIp,
    clientIpHash,
    idempotencyKey,
    idempotencyScope,
  }

  return {
    ok: true,
    ctx,
    respond: (status: number, body: unknown, extraHeaders?: Record<string, string>) => {
      if (idempotencyKey && status >= 200 && status < 300) {
        saveIdempotentResponse(idempotencyScope, idempotencyKey, status, body)
      }
      const errCode =
        status >= 400 && body && typeof body === 'object' && 'error' in body
          ? String((body as { error: unknown }).error)
          : undefined
      return makeResponse(status, body, errCode, extraHeaders)
    },
  }
}
