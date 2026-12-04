import { NextResponse } from 'next/server'

import { emitStructuredLog } from '@/lib/observability/metrics'
import { getPayloadClient } from '@/lib/payloadClient'
import { resetSandboxSession } from '@/lib/sandbox/cleanup'
import {
  applySandboxSessionHeaders,
  createSignedSandboxCookieValue,
  getOrCreateSandboxSessionFromRequest,
  hashSandboxSession,
} from '@/lib/sandbox/session'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  try {
    const current = getOrCreateSandboxSessionFromRequest(req)
    const payload = await getPayloadClient()
    const deleted = await resetSandboxSession(payload, current.sessionId)

    const fresh = createSignedSandboxCookieValue()
    const freshHash = hashSandboxSession(fresh.sessionId)

    emitStructuredLog({
      level: 'info',
      event: 'sandbox_session_reset',
      route: '/api/demo/session/reset',
      statusCode: 200,
      sandboxSessionHash: freshHash,
    })

    const res = NextResponse.json(
      {
        reset: true,
        sessionIdHash: freshHash,
        deletedTickets: deleted.deletedTickets,
        deletedAnnouncements: deleted.deletedAnnouncements,
      },
      { status: 200 },
    )
    applySandboxSessionHeaders(res.headers, { cookieValue: fresh.cookieValue, isNew: true }, req, true)
    return res
  } catch (err) {
    emitStructuredLog({
      level: 'error',
      event: 'sandbox_session_reset_failed',
      route: '/api/demo/session/reset',
      statusCode: 500,
      errorCode: err instanceof Error ? err.name : 'RESET_ERROR',
    })
    return NextResponse.json({ error: 'RESET_FAILED' }, { status: 500 })
  }
}
