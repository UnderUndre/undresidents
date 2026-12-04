'use client'

import { useCallback } from 'react'

import type { TelemetryEventName } from '@/collections/TelemetryEvents'
import { demoFetch } from '@/lib/client/demoFetch'

export type TelemetryRoleMode = 'landing' | 'resident' | 'management'
export type TelemetryLanguage = 'ru' | 'tr'

/**
 * Fire-and-forget Zero-PII telemetry hook (FR-11, NFR-03).
 * Never throws, never blocks UI interaction, and sends ONLY the 3 allowed keys.
 */
export function useTelemetry(roleMode: TelemetryRoleMode, language: TelemetryLanguage) {
  const track = useCallback(
    (eventName: TelemetryEventName, overrideRole?: TelemetryRoleMode) => {
      try {
        void demoFetch('/api/demo/telemetry', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({
            roleMode: overrideRole ?? roleMode,
            eventName,
            language,
          }),
        }).catch(() => {
          // Intentionally swallow network errors so telemetry never affects UX
        })
      } catch {
        // Intentionally swallow
      }
    },
    [roleMode, language],
  )

  return { track }
}
