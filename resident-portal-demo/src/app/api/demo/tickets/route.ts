import { randomBytes } from 'node:crypto'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { simulateDemoTranslation } from '@/lib/demo-i18n/simulator'
import { getPayloadClient } from '@/lib/payloadClient'
import { maybeCleanupExpiredSessions } from '@/lib/sandbox/cleanup'
import { checkDemoTicketQuota } from '@/lib/sandbox/quotas'
import { listOverlayTickets } from '@/lib/sandbox/residentService'
import {
  applySandboxSessionHeaders,
  computeSessionExpiresAt,
  getOrCreateSandboxSessionFromRequest,
} from '@/lib/sandbox/session'
import { runMutatingGuard } from '@/lib/security/guards'

export const dynamic = 'force-dynamic'

/**
 * Strict Zero-PII schema (FR-06, NFR-07):
 * Rejects `name`, `phone`, `email`, `apartment` and any unrecognized fields via `.strict()`.
 */
const createTicketSchema = z
  .object({
    category: z.enum(['lighting', 'plumbing', 'elevator', 'cleaning', 'other']),
    location: z.string().trim().min(2).max(80),
    description: z.string().trim().min(10).max(2000),
    sourceLanguage: z.enum(['tr', 'ru']),
    presetPhotoId: z.enum(['lamp', 'leak', 'elevator', 'trash']).nullable().optional().default(null),
    website: z.string().optional(),
  })
  .strict()

export async function GET(req: Request) {
  const session = getOrCreateSandboxSessionFromRequest(req)
  const url = new URL(req.url)
  const status = url.searchParams.get('status') || undefined
  const category = url.searchParams.get('category') || undefined
  const language = url.searchParams.get('language') || undefined

  const payload = await getPayloadClient()
  void maybeCleanupExpiredSessions(payload)

  const items = await listOverlayTickets(payload, session.sessionId, {
    status,
    category,
    language,
  })

  const res = NextResponse.json({ items }, { status: 200 })
  applySandboxSessionHeaders(res.headers, session, req)
  return res
}

export async function POST(req: Request) {
  const guard = await runMutatingGuard(req, {
    route: '/api/demo/tickets',
    schema: createTicketSchema,
    rateLimitScope: 'tickets',
  })
  if (!guard.ok) return guard.response

  const { ctx, respond } = guard
  const payload = await getPayloadClient()

  const quota = await checkDemoTicketQuota(payload, ctx.sessionId)
  if (!quota.allowed) {
    return respond(422, {
      error: 'SANDBOX_QUOTA_EXCEEDED',
      limit: quota.limit,
      current: quota.current,
      action: 'RESET_DEMO',
    })
  }

  const ticketToken = randomBytes(16).toString('hex')
  const isRu = ctx.data.sourceLanguage === 'ru'
  const translated = simulateDemoTranslation(
    ctx.data.description,
    ctx.data.sourceLanguage,
    isRu ? 'tr' : 'ru',
  )

  const created = await payload.create({
    collection: 'demo-tickets',
    overrideAccess: false,
    context: { sandboxSessionId: ctx.sessionId },
    data: {
      ticketToken,
      sandboxSessionId: ctx.sessionId,
      isSeed: false,
      category: ctx.data.category,
      location: ctx.data.location,
      descriptionRu: isRu ? ctx.data.description : translated.translatedText,
      descriptionTr: isRu ? translated.translatedText : ctx.data.description,
      sourceLanguage: ctx.data.sourceLanguage,
      presetPhotoId: ctx.data.presetPhotoId ?? undefined,
      status: 'RECEIVED',
      publicReplyTr: '',
      publicReplyRu: '',
      isReplyMachineTranslated: false,
      sessionExpiresAt: computeSessionExpiresAt(),
    },
  })

  return respond(201, {
    ticketToken,
    status: 'RECEIVED',
    createdAt: String(created.createdAt || new Date().toISOString()),
  })
}
