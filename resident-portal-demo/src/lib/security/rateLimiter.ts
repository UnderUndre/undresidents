/**
 * In-memory fixed-window rate limiter (ported from UnderUndre/undreseller).
 * Adapted for 001-init FR-12: <= 5 POST requests/min per IP -> HTTP 429 + Retry-After: 60.
 * Single-instance only — REPLICA_COUNT must be 1.
 */

interface WindowState {
  count: number
  windowStart: number
}

const buckets = new Map<string, WindowState>()
const MAX_TRACKED_KEYS = 10_000

export const RATE_LIMIT_MAX = 5
export const RATE_LIMIT_WINDOW_MS = 60_000

export interface RateLimitResult {
  allowed: boolean
  retryAfterSec: number
  remaining: number
}

export function checkRateLimit(
  key: string | null | undefined,
  max = RATE_LIMIT_MAX,
  windowMs = RATE_LIMIT_WINDOW_MS,
  now = Date.now(),
): RateLimitResult {
  if (!key || key.endsWith(':null') || key.endsWith(':unknown')) {
    return { allowed: false, retryAfterSec: 60, remaining: 0 }
  }

  if (buckets.size > MAX_TRACKED_KEYS) {
    for (const [k, v] of buckets) {
      if (now - v.windowStart >= windowMs) {
        buckets.delete(k)
      }
    }
  }

  const existing = buckets.get(key)
  if (!existing || now - existing.windowStart >= windowMs) {
    buckets.set(key, { count: 1, windowStart: now })
    return { allowed: true, retryAfterSec: 0, remaining: Math.max(0, max - 1) }
  }

  existing.count += 1
  if (existing.count > max) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.windowStart + windowMs - now) / 1000))
    return { allowed: false, retryAfterSec: Math.min(60, retryAfterSec), remaining: 0 }
  }

  return { allowed: true, retryAfterSec: 0, remaining: Math.max(0, max - existing.count) }
}

export function resetRateLimitStore(): void {
  buckets.clear()
}

export function assertSingleInstance(): void {
  if (process.env.REPLICA_COUNT && process.env.REPLICA_COUNT !== '1') {
    throw new Error('RATE_LIMITER: in-memory rate limiting requires REPLICA_COUNT=1')
  }
}
