import { NextResponse } from 'next/server'
import { z } from 'zod'

import { ALLOWED_TELEMETRY_EVENTS } from '@/collections/TelemetryEvents'
import { emitStructuredLog } from '@/lib/observability/metrics'
import { getPayloadClient } from '@/lib/payloadClient'
import {
  applySandboxSessionHeaders,
  getOrCreateSandboxSessionFromRequest,
} from '@/lib/sandbox/session'

export const dynamic = 'force-dynamic'

/**
 * Strict Zero-PII telemetry schema (FR-11, analyze.md F1: 16 events).
 * Any unexpected key (e.g. email, phone, text, name) is rejected with HTTP 400.
 */
const telemetrySchema = z
  .object({
    roleMode: z.enum(['landing', 'resident', 'management']),
    eventName: z.enum(ALLOWED_TELEMETRY_EVENTS),
    language: z.enum(['ru', 'tr']),
  })
  .strict()

export async function POST(req: Request) {
  const session = getOrCreateSandboxSessionFromRequest(req)

  let parsedBody: unknown
  try {
    parsedBody = await req.json()
  } catch {
    return NextResponse.json({ error: 'INVALID_JSON' }, { status: 400 })
  }

  const validated = telemetrySchema.safeParse(parsedBody)
  if (!validated.success) {
    return NextResponse.json({ error: 'INVALID_TELEMETRY_PAYLOAD' }, { status: 400 })
  }

  // Non-blocking persistence: always return HTTP 202 even if DB write fails (FR-11, NFR-03)
  try {
    const payload = await getPayloadClient()
    await payload.create({
      collection: 'telemetry-events',
      overrideAccess: false,
      context: { telemetryWrite: true },
      data: {
        sandboxSessionHash: session.sessionHash,
        roleMode: validated.data.roleMode,
        eventName: validated.data.eventName,
        language: validated.data.language,
      },
    })
  } catch (err) {
    emitStructuredLog({
      level: 'warn',
      event: 'telemetry_write_degraded',
      route: '/api/demo/telemetry',
      sandboxSessionHash: session.sessionHash,
      errorCode: err instanceof Error ? err.name : 'TELEMETRY_DB_ERROR',
    })
  }

  const res = NextResponse.json({ accepted: true }, { status: 202 })
  applySandboxSessionHeaders(res.headers, session, req)
  return res
}
