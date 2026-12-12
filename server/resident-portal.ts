import path from 'node:path'
import { createRequire } from 'node:module'
import type { IncomingMessage, ServerResponse } from 'node:http'

export type ResidentHandler = (req: IncomingMessage, res: ServerResponse) => Promise<void>

type NextServerLike = {
  prepare: () => Promise<void>
  getRequestHandler: () => ResidentHandler
}

type NextLoader = (options: { dev: boolean; dir: string }) => NextServerLike

const RESIDENT_PAGE_PREFIXES = ['/ru', '/tr']

// 002 owns these API shapes; everything else under /api belongs to 001.
const CORE_API_PATTERNS: RegExp[] = [
  /^\/health$/,
  /^\/tenants$/,
  /^\/catalog\/search$/,
  /^\/properties\/validate-and-save$/,
  /^\/leads$/,
  /^\/leads\/messenger-click$/,
  /^\/webhooks\/telegram\/[^/]+$/,
  /^\/webhooks\/fub$/,
  /^\/feeds\/[^/]+\/(xml|json)$/,
  /^\/admin\/feeds\/[^/]+\/(xml|json)\/republish$/,
  /^\/private-clients\/auth$/,
  /^\/ops\/outbox\/[^/]+$/,
  /^\/ops\/outbox\/toggle-outage$/,
  /^\/admin\/gdpr-dsr$/,
  /^\/admin\/export-tenant\/[^/]+$/,
  /^\/demos\/status$/,
]

export function isCoreApiPath(pathname: string): boolean {
  const withoutApiPrefix = pathname.startsWith('/api/') ? pathname.slice(4) : pathname
  return CORE_API_PATTERNS.some((pattern) => pattern.test(withoutApiPrefix))
}

export function isResidentApiPath(pathname: string): boolean {
  return pathname.startsWith('/api/') && !isCoreApiPath(pathname)
}

export function isResidentPath(pathname: string): boolean {
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return true
  if (pathname === '/_next' || pathname.startsWith('/_next/')) return true
  return RESIDENT_PAGE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )
}

export async function createResidentPortal(appDir: string, dev: boolean): Promise<{ handle: ResidentHandler }> {
  const require = createRequire(path.join(appDir, 'package.json'))
  const loadNext = require('next') as NextLoader
  const nextServer = loadNext({ dev, dir: appDir })
  await nextServer.prepare()

  return { handle: nextServer.getRequestHandler() }
}