import { createHash } from 'node:crypto'

export const IDEMPOTENCY_TTL_MS = 60_000
const MAX_IDEMPOTENCY_ENTRIES = 10_000

export interface StoredIdempotentResponse {
  statusCode: number
  body: unknown
  expiresAt: number
}

const store = new Map<string, StoredIdempotentResponse>()

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function isValidIdempotencyKey(key: string | null | undefined): key is string {
  return typeof key === 'string' && UUID_V4_REGEX.test(key.trim())
}

function buildCompositeHash(scope: string, key: string): string {
  return createHash('sha256').update(`${scope}:${key.trim().toLowerCase()}`).digest('hex')
}

export function evictExpiredIdempotencyKeys(now = Date.now()): void {
  for (const [k, entry] of store) {
    if (entry.expiresAt <= now) {
      store.delete(k)
    }
  }
}

export function getIdempotentResponse(
  scope: string,
  key: string | null | undefined,
  now = Date.now(),
): StoredIdempotentResponse | null {
  if (!isValidIdempotencyKey(key)) return null
  const composite = buildCompositeHash(scope, key)
  const entry = store.get(composite)
  if (!entry) return null
  if (entry.expiresAt <= now) {
    store.delete(composite)
    return null
  }
  return entry
}

export function saveIdempotentResponse(
  scope: string,
  key: string | null | undefined,
  statusCode: number,
  body: unknown,
  now = Date.now(),
): void {
  if (!isValidIdempotencyKey(key)) return
  if (store.size >= MAX_IDEMPOTENCY_ENTRIES) {
    evictExpiredIdempotencyKeys(now)
  }
  const composite = buildCompositeHash(scope, key)
  store.set(composite, {
    statusCode,
    body,
    expiresAt: now + IDEMPOTENCY_TTL_MS,
  })
}

export function clearIdempotencyStore(): void {
  store.clear()
}
