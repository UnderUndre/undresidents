const REDACTED_KEYS = new Set([
  'email',
  'phonee164',
  'contactname',
  'ip',
  'useragent',
  'turnstiletoken',
  'fub-signature',
  'authorization',
  'cookie',
  'password',
  'secret',
  'token',
  'crmconfig',
  'x-telegram-bot-api-secret-token',
])

export function redactForLog(value: unknown): unknown {
  if (value === null || value === undefined) return value
  if (Array.isArray(value)) return value.map((item) => redactForLog(item))
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (REDACTED_KEYS.has(key.toLowerCase())) {
        out[key] = '[REDACTED]'
      } else {
        out[key] = redactForLog(val)
      }
    }
    return out
  }
  return value
}

export function logStructured(level: 'info' | 'warn' | 'error', event: string, context: Record<string, unknown> = {}): string {
  const entry = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    event,
    ...(redactForLog(context) as Record<string, unknown>),
  })
  if (level === 'error') {
    console.error(entry)
  } else if (level === 'warn') {
    console.warn(entry)
  } else {
    console.log(entry)
  }
  return entry
}
