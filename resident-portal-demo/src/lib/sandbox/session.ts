import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto'

export const SANDBOX_COOKIE_NAME = 'sandbox_session_id'
export const SANDBOX_HEADER_NAME = 'x-sandbox-session'
export const SANDBOX_TTL_MINUTES = 30
export const SANDBOX_TTL_SECONDS = SANDBOX_TTL_MINUTES * 60

function getCookieSecret(): string {
  return (
    process.env.SANDBOX_COOKIE_SECRET ||
    process.env.PAYLOAD_SECRET ||
    'dev-sandbox-cookie-secret-change-in-production'
  )
}

function signSessionId(sessionId: string): string {
  return createHmac('sha256', getCookieSecret()).update(`sandbox:${sessionId}`).digest('hex')
}

export function createSignedSandboxCookieValue(sessionId: string = randomUUID()): {
  sessionId: string
  cookieValue: string
} {
  const mac = signSessionId(sessionId)
  return {
    sessionId,
    cookieValue: `${sessionId}.${mac}`,
  }
}

export function verifySignedSandboxCookieValue(value: string | null | undefined): string | null {
  if (!value || typeof value !== 'string') return null
  const dotIdx = value.lastIndexOf('.')
  if (dotIdx <= 0) return null

  const sessionId = value.slice(0, dotIdx)
  const providedMac = value.slice(dotIdx + 1)

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(sessionId)) {
    return null
  }
  if (!/^[0-9a-f]{64}$/i.test(providedMac)) {
    return null
  }

  const expectedMac = signSessionId(sessionId)
  const expectedBuf = Buffer.from(expectedMac, 'utf-8')
  const providedBuf = Buffer.from(providedMac, 'utf-8')
  if (expectedBuf.length !== providedBuf.length) return null
  if (!timingSafeEqual(expectedBuf, providedBuf)) return null

  return sessionId
}

export function hashSandboxSession(sessionId: string): string {
  return createHash('sha256').update(`sid:${sessionId}`).digest('hex').slice(0, 16)
}

export function computeSessionExpiresAt(now = Date.now()): string {
  return new Date(now + SANDBOX_TTL_MINUTES * 60 * 1000).toISOString()
}

export function parseCookieHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null
  const parts = cookieHeader.split(';')
  for (const part of parts) {
    const eq = part.indexOf('=')
    if (eq === -1) continue
    const k = part.slice(0, eq).trim()
    if (k === name) {
      return decodeURIComponent(part.slice(eq + 1).trim())
    }
  }
  return null
}

/**
 * Resolves the HMAC-signed sandbox session from HttpOnly Cookie (primary)
 * or X-Sandbox-Session header fallback (iframe / third-party cookie restricted environments).
 * Both paths require a valid server-signed HMAC-SHA256 token verified with timingSafeEqual.
 */
export function getOrCreateSandboxSessionFromRequest(req: Request): {
  sessionId: string
  sessionHash: string
  cookieValue: string
  isNew: boolean
} {
  const cookieRaw = parseCookieHeader(req.headers.get('cookie'), SANDBOX_COOKIE_NAME)
  const cookieVerified = verifySignedSandboxCookieValue(cookieRaw)
  if (cookieVerified && cookieRaw) {
    return {
      sessionId: cookieVerified,
      sessionHash: hashSandboxSession(cookieVerified),
      cookieValue: cookieRaw,
      isNew: false,
    }
  }

  const headerRaw = req.headers.get(SANDBOX_HEADER_NAME)?.trim() || null
  const headerVerified = verifySignedSandboxCookieValue(headerRaw)
  if (headerVerified && headerRaw) {
    return {
      sessionId: headerVerified,
      sessionHash: hashSandboxSession(headerVerified),
      cookieValue: headerRaw,
      isNew: false,
    }
  }

  const created = createSignedSandboxCookieValue()
  return {
    sessionId: created.sessionId,
    sessionHash: hashSandboxSession(created.sessionId),
    cookieValue: created.cookieValue,
    isNew: true,
  }
}

function isSecureRequest(req?: Request): boolean {
  if (process.env.NODE_ENV === 'production') return true
  if (!req) return false
  const forwardedProto = req.headers.get('x-forwarded-proto') || ''
  if (forwardedProto.toLowerCase().includes('https')) return true
  return req.url.startsWith('https://')
}

export function buildSandboxSetCookieHeader(cookieValue: string, req?: Request): string {
  const secure = isSecureRequest(req)
  const attrs = [
    `${SANDBOX_COOKIE_NAME}=${encodeURIComponent(cookieValue)}`,
    'Path=/',
    'HttpOnly',
    secure ? 'SameSite=None' : 'SameSite=Lax',
    `Max-Age=${SANDBOX_TTL_SECONDS}`,
  ]
  if (secure) {
    attrs.push('Secure', 'Partitioned')
  }
  return attrs.join('; ')
}

export function applySandboxSessionHeaders(
  headers: Headers,
  session: { cookieValue: string; isNew: boolean },
  req?: Request,
  forceSetCookie = false,
): void {
  headers.set('X-Sandbox-Session', session.cookieValue)
  if (session.isNew || forceSetCookie) {
    headers.append('Set-Cookie', buildSandboxSetCookieHeader(session.cookieValue, req))
  }
}
