import type { Payload } from 'payload'

import { computeSessionExpiresAt } from './session'

export type TicketStatus = 'RECEIVED' | 'IN_PROGRESS' | 'RESPONDED' | 'CLOSED'
export type TicketCategory = 'lighting' | 'plumbing' | 'elevator' | 'cleaning' | 'other'
export type PresetPhotoId = 'lamp' | 'leak' | 'elevator' | 'trash'
export type DemoLanguage = 'tr' | 'ru'

export interface AnnouncementDTO {
  id: string
  isSeed: boolean
  isSessionRecord: boolean
  titleTr: string
  titleRu: string
  bodyTr: string
  bodyRu: string
  sourceLanguage: DemoLanguage
  isMachineTranslated: boolean
  isEmergency: boolean
  isExpired: boolean
  publishedAt: string
  expiresAt: string
}

export interface DemoTicketDTO {
  id: string
  ticketToken: string
  isSeed: boolean
  isSessionRecord: boolean
  category: TicketCategory
  location: string
  descriptionTr: string
  descriptionRu: string
  sourceLanguage: DemoLanguage
  presetPhotoId: PresetPhotoId | null
  status: TicketStatus
  publicReplyTr: string
  publicReplyRu: string
  isReplyMachineTranslated: boolean
  createdAt: string
  updatedAt: string
}

const VALID_TRANSITIONS: Record<TicketStatus, readonly TicketStatus[]> = {
  RECEIVED: ['RECEIVED', 'IN_PROGRESS', 'RESPONDED', 'CLOSED'],
  IN_PROGRESS: ['IN_PROGRESS', 'RESPONDED', 'CLOSED'],
  RESPONDED: ['RESPONDED', 'IN_PROGRESS', 'CLOSED'],
  CLOSED: ['CLOSED', 'IN_PROGRESS'],
}

export function isValidTicketStatusTransition(from: TicketStatus, to: TicketStatus): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false
}

export function isValidTicketTokenFormat(token: string): boolean {
  return /^[0-9a-f]{32}$/.test(token)
}

function mapAnnouncementDoc(doc: Record<string, unknown>, nowMs: number): AnnouncementDTO {
  const expiresAt = String(doc.expiresAt || new Date().toISOString())
  const isExpired = new Date(expiresAt).getTime() < nowMs
  return {
    id: String(doc.id),
    isSeed: Boolean(doc.isSeed),
    isSessionRecord: !doc.isSeed,
    titleTr: String(doc.titleTr || ''),
    titleRu: String(doc.titleRu || ''),
    bodyTr: String(doc.bodyTr || ''),
    bodyRu: String(doc.bodyRu || ''),
    sourceLanguage: (doc.sourceLanguage === 'ru' ? 'ru' : 'tr') as DemoLanguage,
    isMachineTranslated: Boolean(doc.isMachineTranslated),
    isEmergency: Boolean(doc.isEmergency),
    isExpired,
    publishedAt: String(doc.publishedAt || doc.createdAt || new Date().toISOString()),
    expiresAt,
  }
}

function mapTicketDoc(doc: Record<string, unknown>): DemoTicketDTO {
  return {
    id: String(doc.id),
    ticketToken: String(doc.ticketToken || ''),
    isSeed: Boolean(doc.isSeed),
    isSessionRecord: !doc.isSeed,
    category: (doc.category as TicketCategory) || 'other',
    location: String(doc.location || ''),
    descriptionTr: String(doc.descriptionTr || ''),
    descriptionRu: String(doc.descriptionRu || ''),
    sourceLanguage: (doc.sourceLanguage === 'tr' ? 'tr' : 'ru') as DemoLanguage,
    presetPhotoId: (doc.presetPhotoId as PresetPhotoId | null) || null,
    status: (doc.status as TicketStatus) || 'RECEIVED',
    publicReplyTr: String(doc.publicReplyTr || ''),
    publicReplyRu: String(doc.publicReplyRu || ''),
    isReplyMachineTranslated: Boolean(doc.isReplyMachineTranslated),
    createdAt: String(doc.createdAt || new Date().toISOString()),
    updatedAt: String(doc.updatedAt || new Date().toISOString()),
  }
}

/**
 * Overlay query: session-scoped announcements FIRST (newest first), then seed announcements.
 * When includeExpired=false, expired alerts are excluded from active emergency alerts.
 */
export async function listOverlayAnnouncements(
  payload: Payload,
  sandboxSessionId: string,
  includeExpired = false,
): Promise<{
  items: AnnouncementDTO[]
  activeEmergencies: AnnouncementDTO[]
  expiredCount: number
}> {
  const nowMs = Date.now()
  const res = await payload.find({
    collection: 'announcements',
    overrideAccess: false,
    context: { sandboxSessionId },
    limit: 100,
    sort: '-publishedAt',
    where: {
      or: [{ sandboxSessionId: { equals: sandboxSessionId } }, { isSeed: { equals: true } }],
    },
  })

  const all = res.docs.map((d) => mapAnnouncementDoc(d as unknown as Record<string, unknown>, nowMs))
  const sessionItems = all.filter((a) => !a.isSeed)
  const seedItems = all.filter((a) => a.isSeed)
  const ordered = [...sessionItems, ...seedItems]

  const expiredCount = ordered.filter((a) => a.isExpired).length
  const visible = includeExpired ? ordered : ordered.filter((a) => !a.isExpired)
  const activeEmergencies = ordered.filter((a) => a.isEmergency && !a.isExpired)

  return {
    items: visible,
    activeEmergencies,
    expiredCount,
  }
}

/**
 * Overlay query for Management queue: session tickets first, then seed tickets
 * (replacing any seed ticket that has a session-scoped override clone).
 */
export async function listOverlayTickets(
  payload: Payload,
  sandboxSessionId: string,
  filters?: {
    status?: string
    category?: string
    language?: string
  },
): Promise<DemoTicketDTO[]> {
  const res = await payload.find({
    collection: 'demo-tickets',
    overrideAccess: false,
    context: { sandboxSessionId },
    limit: 100,
    sort: '-createdAt',
    where: {
      or: [{ sandboxSessionId: { equals: sandboxSessionId } }, { isSeed: { equals: true } }],
    },
  })

  const rawDocs = res.docs as unknown as Record<string, unknown>[]
  const overriddenSeedTokens = new Set<string>()
  const sessionDocs: DemoTicketDTO[] = []
  const seedDocs: DemoTicketDTO[] = []

  for (const doc of rawDocs) {
    if (!doc.isSeed && doc.sandboxSessionId === sandboxSessionId) {
      const mapped = mapTicketDoc(doc)
      if (typeof doc.seedSourceToken === 'string' && doc.seedSourceToken) {
        overriddenSeedTokens.add(doc.seedSourceToken)
        sessionDocs.push({ ...mapped, ticketToken: doc.seedSourceToken })
      } else {
        sessionDocs.push(mapped)
      }
    } else if (doc.isSeed) {
      seedDocs.push(mapTicketDoc(doc))
    }
  }

  const visibleSeeds = seedDocs.filter((s) => !overriddenSeedTokens.has(s.ticketToken))
  let combined = [...sessionDocs, ...visibleSeeds]

  if (filters?.status && filters.status !== 'ALL') {
    combined = combined.filter((t) => t.status === filters.status)
  }
  if (filters?.category && filters.category !== 'ALL') {
    combined = combined.filter((t) => t.category === filters.category)
  }
  if (filters?.language && filters.language !== 'ALL') {
    combined = combined.filter((t) => t.sourceLanguage === filters.language)
  }

  return combined
}

/**
 * Strict ticket fetch by 128-bit token + sandboxSessionId isolation.
 * Returns null (unified 404) if token belongs to another session or does not exist.
 */
export async function findTicketByTokenForSession(
  payload: Payload,
  ticketToken: string,
  sandboxSessionId: string,
): Promise<DemoTicketDTO | null> {
  if (!isValidTicketTokenFormat(ticketToken)) return null

  // First check if a session-scoped override exists for a seed token
  const overrideRes = await payload.find({
    collection: 'demo-tickets',
    overrideAccess: false,
    context: { sandboxSessionId },
    limit: 1,
    where: {
      and: [
        { sandboxSessionId: { equals: sandboxSessionId } },
        { seedSourceToken: { equals: ticketToken } },
      ],
    },
  })
  if (overrideRes.docs[0]) {
    const mapped = mapTicketDoc(overrideRes.docs[0] as unknown as Record<string, unknown>)
    return { ...mapped, ticketToken }
  }

  // Otherwise check exact token owned by this session or global seed
  const res = await payload.find({
    collection: 'demo-tickets',
    overrideAccess: false,
    context: { sandboxSessionId },
    limit: 1,
    where: {
      and: [
        { ticketToken: { equals: ticketToken } },
        {
          or: [{ sandboxSessionId: { equals: sandboxSessionId } }, { isSeed: { equals: true } }],
        },
      ],
    },
  })

  if (!res.docs[0]) return null
  return mapTicketDoc(res.docs[0] as unknown as Record<string, unknown>)
}

/**
 * Updates a session-owned ticket in place, or creates a session-scoped overlay clone
 * when management replies to one of the 4 global seed tickets (never mutates seed!).
 */
export async function updateTicketForSession(
  payload: Payload,
  params: {
    ticketToken: string
    sandboxSessionId: string
    status?: TicketStatus
    publicReplyTr?: string
    publicReplyRu?: string
    isReplyMachineTranslated?: boolean
    cloneToken: string
  },
): Promise<{ ok: true; ticket: DemoTicketDTO } | { ok: false; code: 'NOT_FOUND' | 'INVALID_TRANSITION' }> {
  if (!isValidTicketTokenFormat(params.ticketToken)) {
    return { ok: false, code: 'NOT_FOUND' }
  }

  // Look for an existing session override for this seed token first
  const overrideRes = await payload.find({
    collection: 'demo-tickets',
    overrideAccess: false,
    context: { sandboxSessionId: params.sandboxSessionId },
    limit: 1,
    where: {
      and: [
        { sandboxSessionId: { equals: params.sandboxSessionId } },
        { seedSourceToken: { equals: params.ticketToken } },
      ],
    },
  })

  const directRes = overrideRes.docs[0]
    ? overrideRes
    : await payload.find({
        collection: 'demo-tickets',
        overrideAccess: false,
        context: { sandboxSessionId: params.sandboxSessionId },
        limit: 1,
        where: {
          and: [
            { ticketToken: { equals: params.ticketToken } },
            {
              or: [
                { sandboxSessionId: { equals: params.sandboxSessionId } },
                { isSeed: { equals: true } },
              ],
            },
          ],
        },
      })

  const existing = directRes.docs[0] as unknown as Record<string, unknown> | undefined
  if (!existing) {
    return { ok: false, code: 'NOT_FOUND' }
  }

  const currentStatus = (existing.status as TicketStatus) || 'RECEIVED'
  const nextStatus = params.status ?? currentStatus

  if (!isValidTicketStatusTransition(currentStatus, nextStatus)) {
    return { ok: false, code: 'INVALID_TRANSITION' }
  }

  const patchData = {
    status: nextStatus,
    publicReplyTr: params.publicReplyTr ?? String(existing.publicReplyTr || ''),
    publicReplyRu: params.publicReplyRu ?? String(existing.publicReplyRu || ''),
    isReplyMachineTranslated:
      params.isReplyMachineTranslated ?? Boolean(existing.isReplyMachineTranslated),
    sessionExpiresAt: computeSessionExpiresAt(),
  }

  // If updating a global seed ticket, create a session-scoped overlay clone instead of mutating seed
  if (Boolean(existing.isSeed)) {
    const created = await payload.create({
      collection: 'demo-tickets',
      overrideAccess: false,
      context: { sandboxSessionId: params.sandboxSessionId },
      data: {
        ticketToken: params.cloneToken,
        sandboxSessionId: params.sandboxSessionId,
        isSeed: false,
        seedSourceToken: String(existing.ticketToken),
        category: existing.category as TicketCategory,
        location: String(existing.location),
        descriptionTr: String(existing.descriptionTr || ''),
        descriptionRu: String(existing.descriptionRu || ''),
        sourceLanguage: (existing.sourceLanguage === 'tr' ? 'tr' : 'ru') as DemoLanguage,
        presetPhotoId: (existing.presetPhotoId as PresetPhotoId | null) || undefined,
        ...patchData,
      },
    })
    const mapped = mapTicketDoc(created as unknown as Record<string, unknown>)
    return { ok: true, ticket: { ...mapped, ticketToken: params.ticketToken } }
  }

  const updated = await payload.update({
    collection: 'demo-tickets',
    id: String(existing.id),
    overrideAccess: false,
    context: { sandboxSessionId: params.sandboxSessionId },
    data: patchData,
  })

  const mapped = mapTicketDoc(updated as unknown as Record<string, unknown>)
  return {
    ok: true,
    ticket: {
      ...mapped,
      ticketToken:
        typeof existing.seedSourceToken === 'string' && existing.seedSourceToken
          ? existing.seedSourceToken
          : mapped.ticketToken,
    },
  }
}
