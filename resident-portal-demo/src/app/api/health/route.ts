import { NextResponse } from 'next/server'

import { getSliSnapshot } from '@/lib/observability/metrics'
import { getPayloadClient } from '@/lib/payloadClient'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const payload = await getPayloadClient()
    const contacts = await payload.count({
      collection: 'contacts',
      overrideAccess: true,
    })

    return NextResponse.json(
      {
        status: 'ok',
        db: 'connected',
        seedContacts: contacts.totalDocs,
        sli: getSliSnapshot(),
        timestamp: new Date().toISOString(),
      },
      { status: 200 },
    )
  } catch (err) {
    return NextResponse.json(
      {
        status: 'degraded',
        db: 'error',
        error: err instanceof Error ? err.name : 'HEALTHCHECK_ERROR',
        sli: getSliSnapshot(),
      },
      { status: 503 },
    )
  }
}
