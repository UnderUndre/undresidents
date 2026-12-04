/**
 * Structured PII-Free JSON Logging & SLI Metrics (plan.md §6, analyze.md M1).
 * NEVER logs contactName, contactPhoneOrEmail, description_*, primaryPain, Cookie, or Authorization.
 */

export interface StructuredLogEntry {
  timestamp: string
  level: 'info' | 'warn' | 'error'
  event: string
  requestId?: string
  route?: string
  statusCode?: number
  latencyMs?: number
  sandboxSessionHash?: string
  errorCode?: string
}

const latencyBucketsMs: number[] = []
const MAX_LATENCY_SAMPLES = 2000

const counters = {
  http_requests_total: 0,
  http_5xx_total: 0,
  pilot_request_saved_total: 0,
  pilot_notification_sent_total: 0,
  pilot_notification_failed_total: 0,
  bot_blocked_total: 0,
}

export function emitStructuredLog(entry: Omit<StructuredLogEntry, 'timestamp'>): void {
  const payload: StructuredLogEntry = {
    timestamp: new Date().toISOString(),
    ...entry,
  }
  process.stdout.write(`${JSON.stringify(payload)}\n`)
}

export function recordHttpMetric(params: {
  requestId: string
  route: string
  statusCode: number
  latencyMs: number
  sandboxSessionHash?: string
  errorCode?: string
}): void {
  counters.http_requests_total += 1
  if (params.statusCode >= 500) {
    counters.http_5xx_total += 1
  }
  if (latencyBucketsMs.length >= MAX_LATENCY_SAMPLES) {
    latencyBucketsMs.shift()
  }
  latencyBucketsMs.push(params.latencyMs)

  emitStructuredLog({
    level: params.statusCode >= 500 ? 'error' : params.statusCode >= 400 ? 'warn' : 'info',
    event: 'http_request',
    requestId: params.requestId,
    route: params.route,
    statusCode: params.statusCode,
    latencyMs: params.latencyMs,
    sandboxSessionHash: params.sandboxSessionHash,
    errorCode: params.errorCode,
  })
}

export function incrementPilotSaved(): void {
  counters.pilot_request_saved_total += 1
  emitStructuredLog({ level: 'info', event: 'pilot_request_saved_total' })
}

export function incrementPilotNotificationSent(): void {
  counters.pilot_notification_sent_total += 1
  emitStructuredLog({ level: 'info', event: 'pilot_notification_sent_total' })
}

export function incrementPilotNotificationFailed(errorCode: string): void {
  counters.pilot_notification_failed_total += 1
  emitStructuredLog({
    level: 'warn',
    event: 'pilot_notification_failed_total',
    errorCode,
  })
}

export function incrementBotBlocked(route: string): void {
  counters.bot_blocked_total += 1
  emitStructuredLog({ level: 'warn', event: 'bot_blocked', route })
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)
  return Math.round(sorted[idx] * 100) / 100
}

export function getSliSnapshot() {
  const sorted = [...latencyBucketsMs].sort((a, b) => a - b)
  const errorRatePct =
    counters.http_requests_total > 0
      ? Math.round((counters.http_5xx_total / counters.http_requests_total) * 10000) / 100
      : 0

  return {
    sli1_latency: {
      sampleCount: sorted.length,
      p95Ms: percentile(sorted, 95),
      p99Ms: percentile(sorted, 99),
    },
    sli2_errorRate: {
      totalRequests: counters.http_requests_total,
      total5xx: counters.http_5xx_total,
      errorRatePct,
    },
    sli3_conversionPipeline: {
      pilot_request_saved_total: counters.pilot_request_saved_total,
      pilot_notification_sent_total: counters.pilot_notification_sent_total,
      pilot_notification_failed_total: counters.pilot_notification_failed_total,
    },
    security: {
      bot_blocked_total: counters.bot_blocked_total,
    },
  }
}
