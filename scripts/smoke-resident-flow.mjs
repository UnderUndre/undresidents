#!/usr/bin/env node
/**
 * End-to-end check for the 001 resident portal: resident creates a zero-PII
 * ticket, management replies in TR/RU, the resident sees the status, then the
 * sandbox session is reset so the run leaves no records behind.
 *
 * Usage:
 *   node scripts/smoke-resident-flow.mjs
 *   RESIDENT_URL=http://localhost:3001 node scripts/smoke-resident-flow.mjs
 */

import { randomUUID } from 'node:crypto'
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

const residentUrl = (process.env.RESIDENT_URL ?? hubState?.residentUrl ?? 'http://localhost:3000').replace(/\/+$/, '')

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

function sandboxCookieFrom(response) {
  const cookies = response.headers.getSetCookie?.() ?? []
  const raw = cookies.find((cookie) => cookie.startsWith('sandbox_session_id='))
  if (raw) return raw.split(';')[0]
  const combined = response.headers.get('set-cookie')
  if (combined?.startsWith('sandbox_session_id=')) return combined.split(';')[0]
  return null
}

async function request(path, options = {}) {
  const headers = options.headers ?? {}
  if (options.cookie) headers.cookie = options.cookie

  const response = await fetch(`${residentUrl}${path}`, {
    ...options,
    headers,
    signal: AbortSignal.timeout(120_000),
  })
  const text = await response.text()
  let body = null
  try {
    body = JSON.parse(text)
  } catch {
    body = text
  }
  return { response, body }
}

async function main() {
  const landing = await request('/ru')
  assert(landing.response.ok, `GET /ru failed: HTTP ${landing.response.status}`)

  let cookie = sandboxCookieFrom(landing.response)
  if (!cookie) {
    const bootstrap = await request('/api/demo/contacts')
    assert(bootstrap.response.ok, `GET /api/demo/contacts failed: HTTP ${bootstrap.response.status}`)
    cookie = sandboxCookieFrom(bootstrap.response)
  }
  assert(cookie, 'could not establish a sandbox session cookie')

  const create = await request('/api/demo/tickets', {
    method: 'POST',
    cookie,
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': randomUUID(),
    },
    body: JSON.stringify({
      category: 'plumbing',
      location: 'A/B',
      description: 'End-to-end demo ticket created by the smoke test.',
      sourceLanguage: 'ru',
      presetPhotoId: 'leak',
      website: '',
    }),
  })
  assert(create.response.ok, `POST /api/demo/tickets failed: HTTP ${create.response.status}`)
  const token = create.body.ticketToken
  assert(typeof token === 'string' && token.length >= 32, 'ticket token missing')
  cookie = sandboxCookieFrom(create.response) ?? cookie

  const reply = await request(`/api/demo/tickets/${token}`, {
    method: 'PATCH',
    cookie,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      status: 'RESPONDED',
      publicReplyTr: 'Su kaçağı kapatıldı, bakım tamamlandı.',
      publicReplyRu: 'Протечка устранена, ремонт завершён.',
      isReplyMachineTranslated: false,
    }),
  })
  assert(reply.response.ok, `PATCH ticket failed: HTTP ${reply.response.status}`)
  assert(reply.body.ticket?.status === 'RESPONDED', 'ticket status was not RESPONDED')

  const status = await request(`/api/demo/tickets/${token}`, { cookie })
  assert(status.response.ok, `GET ticket status failed: HTTP ${status.response.status}`)
  assert(status.body.ticket?.publicReplyTr?.length > 0, 'TR reply missing')
  assert(status.body.ticket?.publicReplyRu?.length > 0, 'RU reply missing')

  const reset = await request('/api/demo/session/reset', { method: 'POST', cookie })
  assert(reset.response.ok, `POST /api/demo/session/reset failed: HTTP ${reset.response.status}`)
  assert(reset.body.reset === true, 'session reset did not confirm')
  assert((reset.body.deletedTickets ?? 0) >= 1, 'session reset did not delete the test ticket')

  console.log('PASS  001 resident flow: create ticket -> management reply -> resident status -> reset')
  console.log(`      ticket ${token.slice(0, 8)}… · deleted ${reset.body.deletedTickets} ticket(s) on reset`)
}

main().catch((error) => {
  console.error(`FAIL  001 resident flow — ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
})