import type { Payload } from 'payload'

import { emitStructuredLog } from '../observability/metrics'

const CLEANUP_INTERVAL_MS = 5 * 60 * 1000
let lastCleanupAt = 0

export async function resetSandboxSession(
  payload: Payload,
  sandboxSessionId: string,
): Promise<{ deletedTickets: number; deletedAnnouncements: number }> {
  const ticketsResult = await payload.delete({
    collection: 'demo-tickets',
    overrideAccess: false,
    context: { sandboxSessionId },
    where: {
      and: [
        { sandboxSessionId: { equals: sandboxSessionId } },
        { isSeed: { equals: false } },
      ],
    },
  })

  const announcementsResult = await payload.delete({
    collection: 'announcements',
    overrideAccess: false,
    context: { sandboxSessionId },
    where: {
      and: [
        { sandboxSessionId: { equals: sandboxSessionId } },
        { isSeed: { equals: false } },
      ],
    },
  })

  return {
    deletedTickets: ticketsResult.docs.length,
    deletedAnnouncements: announcementsResult.docs.length,
  }
}

/**
 * Throttled background TTL cleanup (runs at most once every 5 minutes).
 * Evicts session-scoped records where sessionExpiresAt < NOW() without touching isSeed records.
 */
export async function maybeCleanupExpiredSessions(payload: Payload): Promise<void> {
  const now = Date.now()
  if (now - lastCleanupAt < CLEANUP_INTERVAL_MS) return
  lastCleanupAt = now

  const nowIso = new Date(now).toISOString()

  try {
    await payload.delete({
      collection: 'demo-tickets',
      overrideAccess: true,
      where: {
        and: [
          { isSeed: { equals: false } },
          { sessionExpiresAt: { less_than: nowIso } },
        ],
      },
    })

    await payload.delete({
      collection: 'announcements',
      overrideAccess: true,
      where: {
        and: [
          { isSeed: { equals: false } },
          { sessionExpiresAt: { less_than: nowIso } },
        ],
      },
    })

    emitStructuredLog({ level: 'info', event: 'sandbox_ttl_cleanup_completed' })
  } catch (err) {
    emitStructuredLog({
      level: 'warn',
      event: 'sandbox_ttl_cleanup_failed',
      errorCode: err instanceof Error ? err.name : 'CLEANUP_ERROR',
    })
  }
}
