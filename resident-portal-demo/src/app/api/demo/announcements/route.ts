import { NextResponse } from 'next/server'
import { z } from 'zod'

import { getPayloadClient } from '@/lib/payloadClient'
import { maybeCleanupExpiredSessions } from '@/lib/sandbox/cleanup'
import { checkAnnouncementQuota } from '@/lib/sandbox/quotas'
import { listOverlayAnnouncements } from '@/lib/sandbox/residentService'
import {
  applySandboxSessionHeaders,
  computeSessionExpiresAt,
  getOrCreateSandboxSessionFromRequest,
} from '@/lib/sandbox/session'
import { runMutatingGuard } from '@/lib/security/guards'

export const dynamic = 'force-dynamic'

const createAnnouncementSchema = z
  .object({
    titleTr: z.string().trim().max(150).optional().default(''),
    titleRu: z.string().trim().max(150).optional().default(''),
    bodyTr: z.string().trim().max(2000).optional().default(''),
    bodyRu: z.string().trim().max(2000).optional().default(''),
    sourceLanguage: z.enum(['tr', 'ru']),
    isMachineTranslated: z.boolean().optional().default(false),
    isEmergency: z.boolean().optional().default(false),
    expiresInHours: z.coerce.number().int().min(1).max(720).optional().default(24),
    website: z.string().optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    const srcTitle = val.sourceLanguage === 'tr' ? val.titleTr : val.titleRu
    const srcBody = val.sourceLanguage === 'tr' ? val.bodyTr : val.bodyRu
    if (srcTitle.length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [val.sourceLanguage === 'tr' ? 'titleTr' : 'titleRu'],
        message: 'Title must be at least 3 characters',
      })
    }
    if (srcBody.length < 10) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [val.sourceLanguage === 'tr' ? 'bodyTr' : 'bodyRu'],
        message: 'Body must be at least 10 characters',
      })
    }
  })

export async function GET(req: Request) {
  const session = getOrCreateSandboxSessionFromRequest(req)
  const url = new URL(req.url)
  const includeExpired = url.searchParams.get('includeExpired') === 'true'
  const payload = await getPayloadClient()

  void maybeCleanupExpiredSessions(payload)

  const overlay = await listOverlayAnnouncements(payload, session.sessionId, includeExpired)
  const res = NextResponse.json(overlay, { status: 200 })
  applySandboxSessionHeaders(res.headers, session, req)
  return res
}

export async function POST(req: Request) {
  const guard = await runMutatingGuard(req, {
    route: '/api/demo/announcements',
    schema: createAnnouncementSchema,
    rateLimitScope: 'announcements',
  })
  if (!guard.ok) return guard.response

  const { ctx, respond } = guard
  const payload = await getPayloadClient()

  const quota = await checkAnnouncementQuota(payload, ctx.sessionId)
  if (!quota.allowed) {
    return respond(422, {
      error: 'SANDBOX_QUOTA_EXCEEDED',
      limit: quota.limit,
      current: quota.current,
      action: 'RESET_DEMO',
    })
  }

  const now = Date.now()
  const publishedAt = new Date(now).toISOString()
  const expiresAt = new Date(now + ctx.data.expiresInHours * 60 * 60 * 1000).toISOString()

  const created = await payload.create({
    collection: 'announcements',
    overrideAccess: false,
    context: { sandboxSessionId: ctx.sessionId },
    data: {
      sandboxSessionId: ctx.sessionId,
      isSeed: false,
      titleTr: ctx.data.titleTr,
      titleRu: ctx.data.titleRu,
      bodyTr: ctx.data.bodyTr,
      bodyRu: ctx.data.bodyRu,
      sourceLanguage: ctx.data.sourceLanguage,
      isMachineTranslated: ctx.data.isMachineTranslated,
      isEmergency: ctx.data.isEmergency,
      publishedAt,
      expiresAt,
      sessionExpiresAt: computeSessionExpiresAt(now),
    },
  })

  return respond(201, {
    id: String(created.id),
    titleTr: ctx.data.titleTr,
    titleRu: ctx.data.titleRu,
    isEmergency: ctx.data.isEmergency,
    isMachineTranslated: ctx.data.isMachineTranslated,
    publishedAt,
    expiresAt,
  })
}
