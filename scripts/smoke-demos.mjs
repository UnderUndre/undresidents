#!/usr/bin/env node
/**
 * Read-only smoke test for the unified UnderUndre demo hub.
 *
 * Checks that:
 *   - 002 core serves its SPA, catalog API and the cross-demo status endpoint
 *   - 001 resident portal serves its UI and demo APIs (SQLite/SQLite-backed)
 *
 * Usage:
 *   node scripts/smoke-demos.mjs
 *   CORE_URL=http://localhost:3000 RESIDENT_URL=http://localhost:3001 node scripts/smoke-demos.mjs
 *
 * This script does not create tickets, leads or other mutable demo records.
 */

import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const hubStateFile = path.resolve(__dirname, '..', '.demo-hub.json')
let hubState = null
if (existsSync(hubStateFile)) {
  try {
    hubState = JSON.parse(readFileSync(hubStateFile, 'utf8'))
  } catch {
    hubState = null
  }
}

const coreUrl = (process.env.CORE_URL ?? hubState?.coreUrl ?? 'http://localhost:3000').replace(/\/+$/, '')
const residentUrl = (process.env.RESIDENT_URL ?? hubState?.residentUrl ?? 'http://localhost:3000').replace(/\/+$/, '')

const results = []
let failed = 0

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

async function getJson(url, timeoutMs = 120_000) {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) })
  const text = await response.text()
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${text.slice(0, 240)}`)
  try {
    return JSON.parse(text)
  } catch {
    throw new Error('Expected JSON response but got non-JSON body')
  }
}

async function getText(url, timeoutMs = 120_000) {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) })
  const text = await response.text()
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${text.slice(0, 240)}`)
  return text
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function check(name, fn, attempts = 5) {
  let lastError = null
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const detail = await fn()
      results.push({ ok: true, name })
      console.log(`PASS  ${name}${detail ? ` — ${detail}` : ''}`)
      return
    } catch (error) {
      lastError = error
      // Dev servers can stall for a moment on cold start. Retry before failing.
      if (attempt < attempts) await sleep(1_500)
    }
  }
  failed += 1
  results.push({ ok: false, name })
  console.error(`FAIL  ${name} — ${lastError instanceof Error ? lastError.message : String(lastError)}`)
}

async function warmup() {
  // The first 001 page/request can compile the Next app on demand. Warm it before
  // the timed checks so a cold start does not look like an outage.
  await getText(`${residentUrl}/ru`, 120_000).catch(() => {})
  await getJson(`${residentUrl}/api/resident/health`, 120_000).catch(() => {})
}

await warmup()

await check('002 core /api/health', async () => {
  const body = await getJson(`${coreUrl}/api/health`)
  assert(body.status === 'ok', `status=${body.status}`)
  return `engine=${body.engine}`
})

await check('root serves the app shell (hub by default)', async () => {
  const html = await getText(`${coreUrl}/`)
  assert(html.includes('id="root"'), 'root mount node not found')
  return `${html.length} bytes`
})

await check('002 core SPA shell at /core', async () => {
  const html = await getText(`${coreUrl}/core`)
  assert(html.includes('id="root"'), '/core mount node not found')
  return `${html.length} bytes`
})

await check('002 core catalog search', async () => {
  const body = await getJson(`${coreUrl}/api/catalog/search?tenantSlug=dubai-meridian`)
  assert(Array.isArray(body.items), 'items is not an array')
  assert(body.totalDocs > 0, `totalDocs=${body.totalDocs}`)
  return `${body.totalDocs} items`
})

await check('002 cross-demo status endpoint', async () => {
  const body = await getJson(`${coreUrl}/api/demos/status`)
  assert(body.core?.healthy === true, `core not healthy: ${JSON.stringify(body.core)}`)
  assert(body.resident?.healthy === true, `resident not healthy: ${JSON.stringify(body.resident)}`)
  return 'both healthy'
})

await check('001 resident /api/resident/health', async () => {
  const body = await getJson(`${residentUrl}/api/resident/health`)
  assert(body.db === 'connected', `db=${body.db}`)
  return `contacts=${body.seedContacts}`
})

await check('001 resident UI (RU)', async () => {
  const html = await getText(`${residentUrl}/ru`)
  assert(html.length > 10_000, `page too small (${html.length} bytes)`)
  assert(html.includes('lang="ru"'), 'RU document language not found')
  assert(html.includes('<title>'), 'document title not found')
  return `${html.length} bytes`
})

await check('001 resident UI (RU, resident mode)', async () => {
  const html = await getText(`${residentUrl}/ru/resident`)
  assert(html.length > 10_000, `page too small (${html.length} bytes)`)
  assert(html.includes('lang="ru"'), 'RU document language not found')
  return `${html.length} bytes`
})

await check('001 resident UI (RU, management mode)', async () => {
  const html = await getText(`${residentUrl}/ru/management`)
  assert(html.length > 10_000, `page too small (${html.length} bytes)`)
  assert(html.includes('lang="ru"'), 'RU document language not found')
  return `${html.length} bytes`
})

await check('001 resident announcements API', async () => {
  const body = await getJson(`${residentUrl}/api/demo/announcements`)
  assert(Array.isArray(body.items), 'items is not an array')
  assert(body.items.length > 0, 'items is empty')
  return `${body.items.length} announcements`
})

await check('001 resident contacts API', async () => {
  const body = await getJson(`${residentUrl}/api/demo/contacts`)
  assert(Array.isArray(body.items), 'items is not an array')
  assert(body.items.length >= 6, `items.length=${body.items.length}`)
  return `${body.items.length} contacts`
})

const passed = results.length - failed
console.log(`\n${passed}/${results.length} demo checks passed`)
if (failed > 0) process.exit(1)