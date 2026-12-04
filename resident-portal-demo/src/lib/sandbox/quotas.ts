import type { Payload } from 'payload'

export const MAX_DEMO_TICKETS_PER_SESSION = 20
export const MAX_ANNOUNCEMENTS_PER_SESSION = 10

export interface QuotaCheckResult {
  allowed: boolean
  current: number
  limit: number
}

export async function checkDemoTicketQuota(
  payload: Payload,
  sandboxSessionId: string,
): Promise<QuotaCheckResult> {
  const result = await payload.count({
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

  return {
    allowed: result.totalDocs < MAX_DEMO_TICKETS_PER_SESSION,
    current: result.totalDocs,
    limit: MAX_DEMO_TICKETS_PER_SESSION,
  }
}

export async function checkAnnouncementQuota(
  payload: Payload,
  sandboxSessionId: string,
): Promise<QuotaCheckResult> {
  const result = await payload.count({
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
    allowed: result.totalDocs < MAX_ANNOUNCEMENTS_PER_SESSION,
    current: result.totalDocs,
    limit: MAX_ANNOUNCEMENTS_PER_SESSION,
  }
}
