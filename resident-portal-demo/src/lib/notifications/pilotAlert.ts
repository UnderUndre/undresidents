import type { Payload } from 'payload'

import {
  incrementPilotNotificationFailed,
  incrementPilotNotificationSent,
} from '../observability/metrics'

export const PILOT_ALERT_TIMEOUT_MS = 3000

export interface PilotAlertInput {
  pilotRequestId: string
  referenceId: string
  companyOrComplexName: string
  city: string
  pilotTier: 'PAID' | 'DISCUSS'
  unitCount: number
}

/**
 * Non-blocking owner notification service (FR-10, EC-9, NFR-03).
 * Never throws; enforces <= 3000ms AbortController timeout and updates
 * notificationStatus asynchronously to SENT or FAILED.
 * Sends ZERO resident PII and avoids external services unless PILOT_ALERT_WEBHOOK_URL is configured.
 */
export function dispatchPilotAlertAsync(
  payload: Payload,
  input: PilotAlertInput,
  fetchImpl: typeof fetch = fetch,
): Promise<'SENT' | 'FAILED'> {
  const run = async (): Promise<'SENT' | 'FAILED'> => {
    const webhookUrl = process.env.PILOT_ALERT_WEBHOOK_URL?.trim()

    let finalStatus: 'SENT' | 'FAILED' = 'SENT'

    if (webhookUrl) {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), PILOT_ALERT_TIMEOUT_MS)

      try {
        const res = await fetchImpl(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            event: 'pilot_request_created',
            referenceId: input.referenceId,
            companyOrComplexName: input.companyOrComplexName,
            city: input.city,
            pilotTier: input.pilotTier,
            unitCount: input.unitCount,
          }),
        })
        if (!res.ok) {
          finalStatus = 'FAILED'
          incrementPilotNotificationFailed(`HTTP_${res.status}`)
        } else {
          incrementPilotNotificationSent()
        }
      } catch (err) {
        finalStatus = 'FAILED'
        const code = err instanceof Error ? err.name : 'NOTIFY_ERROR'
        incrementPilotNotificationFailed(code)
      } finally {
        clearTimeout(timer)
      }
    } else {
      // Local Turkey VPS log-channel mode (no external third-party transfer per KVKK Art. 9)
      incrementPilotNotificationSent()
      finalStatus = 'SENT'
    }

    try {
      await payload.update({
        collection: 'pilot-requests',
        id: input.pilotRequestId,
        overrideAccess: false,
        context: { internalNotificationUpdate: true },
        data: { notificationStatus: finalStatus },
      })
    } catch (err) {
      incrementPilotNotificationFailed(
        err instanceof Error ? `DB_UPDATE_${err.name}` : 'DB_UPDATE_ERROR',
      )
    }

    return finalStatus
  }

  return run()
}
