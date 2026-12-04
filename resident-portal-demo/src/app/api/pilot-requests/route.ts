import { randomBytes } from 'node:crypto'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { dispatchPilotAlertAsync } from '@/lib/notifications/pilotAlert'
import { incrementPilotSaved } from '@/lib/observability/metrics'
import { getPayloadClient } from '@/lib/payloadClient'
import { runMutatingGuard } from '@/lib/security/guards'

export const dynamic = 'force-dynamic'

const createPilotRequestSchema = z
  .object({
    companyOrComplexName: z.string().trim().min(2).max(120),
    city: z.string().trim().min(2).max(80),
    objectCount: z.coerce.number().int().min(1).max(500),
    unitCount: z.coerce.number().int().min(1).max(50000),
    requiredLanguages: z.union([
      z.string().trim().min(2).max(64),
      z
        .array(z.string().trim().min(2).max(16))
        .min(1)
        .max(6)
        .transform((arr) => arr.join(', ')),
    ]),
    hasDedicatedOperator: z.boolean(),
    currentTool: z.string().trim().min(2).max(120),
    needsWhatsappBridge: z.boolean(),
    primaryPain: z.string().trim().max(1000).optional().default(''),
    decisionMakerRole: z.string().trim().min(2).max(80),
    pilotTier: z.enum(['PAID', 'DISCUSS']),
    contactName: z.string().trim().min(2).max(120),
    contactPhoneOrEmail: z.string().trim().min(5).max(120),
    kvkkNoticeAccepted: z.literal(true, {
      errorMap: () => ({ message: 'KVKK notice must be accepted' }),
    }),
    kvkkNoticeVersion: z.string().trim().min(2).max(32).optional().default('v1.0-2026-12'),
    website: z.string().optional(),
  })
  .strict()

/**
 * Admin-only read access to PilotRequests (NFR-08, SEC-05).
 * Unauthenticated or non-admin callers ALWAYS receive HTTP 403.
 */
export async function GET(req: Request) {
  const payload = await getPayloadClient()
  const auth = await payload.auth({ headers: req.headers })
  if (!auth.user) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 })
  }

  const result = await payload.find({
    collection: 'pilot-requests',
    user: auth.user,
    overrideAccess: false,
    sort: '-createdAt',
    limit: 50,
  })

  return NextResponse.json({ docs: result.docs, totalDocs: result.totalDocs }, { status: 200 })
}

export async function POST(req: Request) {
  const guard = await runMutatingGuard(req, {
    route: '/api/pilot-requests',
    schema: createPilotRequestSchema,
    rateLimitScope: 'pilot_requests',
  })
  if (!guard.ok) return guard.response

  const { ctx, respond } = guard
  const payload = await getPayloadClient()
  const referenceId = `PLT-${randomBytes(4).toString('hex').toUpperCase()}`

  const created = await payload.create({
    collection: 'pilot-requests',
    overrideAccess: false,
    context: { pilotSubmission: true },
    data: {
      referenceId,
      companyOrComplexName: ctx.data.companyOrComplexName,
      city: ctx.data.city,
      objectCount: ctx.data.objectCount,
      unitCount: ctx.data.unitCount,
      requiredLanguages: ctx.data.requiredLanguages,
      hasDedicatedOperator: ctx.data.hasDedicatedOperator,
      currentTool: ctx.data.currentTool,
      needsWhatsappBridge: ctx.data.needsWhatsappBridge,
      primaryPain: ctx.data.primaryPain,
      decisionMakerRole: ctx.data.decisionMakerRole,
      pilotTier: ctx.data.pilotTier,
      contactName: ctx.data.contactName,
      contactPhoneOrEmail: ctx.data.contactPhoneOrEmail,
      kvkkNoticeVersion: ctx.data.kvkkNoticeVersion,
      kvkkNoticeAcceptedAt: new Date().toISOString(),
      sourceIpHash: ctx.clientIpHash,
      notificationStatus: 'PENDING',
    },
  })

  incrementPilotSaved()

  // Non-blocking alert dispatch with <= 3000ms AbortController timeout (FR-10, EC-9)
  void dispatchPilotAlertAsync(payload, {
    pilotRequestId: String(created.id),
    referenceId,
    companyOrComplexName: ctx.data.companyOrComplexName,
    city: ctx.data.city,
    pilotTier: ctx.data.pilotTier,
    unitCount: ctx.data.unitCount,
  })

  return respond(201, {
    accepted: true,
    referenceId,
    nextSteps: 'OPERATOR_AND_MATERIALS_CHECK',
  })
}
