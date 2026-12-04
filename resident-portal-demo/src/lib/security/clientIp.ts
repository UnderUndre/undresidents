import { createHash } from 'node:crypto'

/**
 * Trusted client-IP extraction (ported from UnderUndre/undreseller).
 * Takes the LAST hop of x-forwarded-for that is not loopback/internal.
 * Fail-closed in production when no trusted proxy header is present unless CLIENT_IP_SOURCE=direct.
 */
export function clientIpFrom(
  req: Request,
  env = process.env.NODE_ENV,
  source = process.env.CLIENT_IP_SOURCE || 'proxy',
): string | null {
  const cf = req.headers.get('cf-connecting-ip')
  if (cf && !isLoopbackOrInternal(cf)) return cf.trim()

  const xff = req.headers.get('x-forwarded-for')
  if (xff) {
    const hops = xff
      .split(',')
      .map((h) => h.trim())
      .filter(Boolean)
    for (let i = hops.length - 1; i >= 0; i--) {
      const hop = hops[i]
      if (!isLoopbackOrInternal(hop)) return hop
    }
  }

  const realIp = req.headers.get('x-real-ip')
  if (realIp && !isLoopbackOrInternal(realIp)) return realIp.trim()

  if (env === 'test' || env === 'development' || source === 'direct') {
    return '127.0.0.1'
  }

  return null
}

export function hashClientIp(ip: string | null): string {
  if (!ip) return 'unknown'
  return createHash('sha256').update(`ip:${ip}`).digest('hex').slice(0, 16)
}

function isLoopbackOrInternal(ip: string): boolean {
  const clean = ip.trim()
  return (
    clean === '127.0.0.1' ||
    clean === '::1' ||
    clean === '::ffff:127.0.0.1' ||
    clean.startsWith('10.') ||
    clean.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(clean)
  )
}
