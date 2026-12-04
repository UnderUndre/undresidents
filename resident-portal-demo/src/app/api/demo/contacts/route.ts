import { NextResponse } from 'next/server'

import { getPayloadClient } from '@/lib/payloadClient'
import {
  applySandboxSessionHeaders,
  getOrCreateSandboxSessionFromRequest,
} from '@/lib/sandbox/session'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const session = getOrCreateSandboxSessionFromRequest(req)
  const payload = await getPayloadClient()

  const result = await payload.find({
    collection: 'contacts',
    overrideAccess: false,
    sort: 'sortOrder',
    limit: 50,
  })

  const items = result.docs.map((doc) => {
    const d = doc as unknown as Record<string, unknown>
    return {
      id: String(d.id),
      category: String(d.category || 'management'),
      nameTr: String(d.nameTr || ''),
      nameRu: String(d.nameRu || ''),
      phoneDisplay: String(d.phoneDisplay || ''),
      phoneHref: String(d.phoneHref || ''),
      hoursTr: String(d.hoursTr || ''),
      hoursRu: String(d.hoursRu || ''),
      isEmergency: Boolean(d.isEmergency),
      sortOrder: Number(d.sortOrder || 0),
    }
  })

  const res = NextResponse.json({ items }, { status: 200 })
  applySandboxSessionHeaders(res.headers, session, req)
  return res
}
