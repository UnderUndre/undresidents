import { randomBytes } from 'node:crypto'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { getPayloadClient } from '@/lib/payloadClient'
import {
  findTicketByTokenForSession,
  updateTicketForSession,
} from '@/lib/sandbox/residentService'
import {
  applySandboxSessionHeaders,
  getOrCreateSandboxSessionFromRequest,
} from '@/lib/sandbox/session'
import { runMutatingGuard } from '@/lib/security/guards'

export const dynamic = 'force-dynamic'

const patchTicketSchema = z
  .object({
    status: z.enum(['RECEIVED', 'IN_PROGRESS', 'RESPONDED', 'CLOSED']).optional(),
    publicReplyTr: z.string().trim().max(2000).optional(),
    publicReplyRu: z.string().trim().max(2000).optional(),
    isReplyMachineTranslated: z.boolean().optional(),
    website: z.string().optional(),
  })
  .strict()
  .refine(
    (val) =>
      val.status !== undefined ||
      val.publicReplyTr !== undefined ||
      val.publicReplyRu !== undefined,
    { message: 'At least one field (status or reply) is required' },
  )

export async function GET(
  req: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params
  const session = getOrCreateSandboxSessionFromRequest(req)
  const payload = await getPayloadClient()

  const ticket = await findTicketByTokenForSession(payload, token, session.sessionId)
  if (!ticket) {
    const res = NextResponse.json({ error: 'TICKET_NOT_FOUND' }, { status: 404 })
    applySandboxSessionHeaders(res.headers, session, req)
    return res
  }

  const res = NextResponse.json({ ticket }, { status: 200 })
  applySandboxSessionHeaders(res.headers, session, req)
  return res
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params
  const guard = await runMutatingGuard(req, {
    route: '/api/demo/tickets/[token]',
    schema: patchTicketSchema,
    rateLimitScope: 'ticket_patch',
    rateLimitMax: 20,
  })
  if (!guard.ok) return guard.response

  const { ctx, respond } = guard
  const payload = await getPayloadClient()

  const result = await updateTicketForSession(payload, {
    ticketToken: token,
    sandboxSessionId: ctx.sessionId,
    status: ctx.data.status,
    publicReplyTr: ctx.data.publicReplyTr,
    publicReplyRu: ctx.data.publicReplyRu,
    isReplyMachineTranslated: ctx.data.isReplyMachineTranslated,
    cloneToken: randomBytes(16).toString('hex'),
  })

  if (!result.ok) {
    if (result.code === 'NOT_FOUND') {
      return respond(404, { error: 'TICKET_NOT_FOUND' })
    }
    return respond(400, { error: 'INVALID_STATUS_TRANSITION' })
  }

  return respond(200, { ticket: result.ticket })
}
