import { randomUUID } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import { resolveLocalizedField, simulateDemoTranslation } from '@/lib/demo-i18n/simulator'
import { dispatchPilotAlertAsync } from '@/lib/notifications/pilotAlert'
import { isValidTicketStatusTransition, isValidTicketTokenFormat } from '@/lib/sandbox/residentService'
import {
  buildSandboxSetCookieHeader,
  createSignedSandboxCookieValue,
  getOrCreateSandboxSessionFromRequest,
  verifySignedSandboxCookieValue,
} from '@/lib/sandbox/session'
import { runMutatingGuard } from '@/lib/security/guards'
import { clearIdempotencyStore } from '@/lib/security/idempotency'
import { resetRateLimitStore } from '@/lib/security/rateLimiter'
import { down as migrationDown, up as migrationUp } from '@/migrations/20261211_144334_initial_expand'

const simpleSchema = z
  .object({
    location: z.string().min(2),
    website: z.string().optional(),
  })
  .strict()

describe('Sandbox Session HMAC Signing (T013)', () => {
  it('signs and verifies a valid sandbox session cookie and rejects tampering', () => {
    const { sessionId, cookieValue } = createSignedSandboxCookieValue()
    expect(verifySignedSandboxCookieValue(cookieValue)).toBe(sessionId)

    const tampered = `${cookieValue.slice(0, -1)}${cookieValue.endsWith('a') ? 'b' : 'a'}`
    expect(verifySignedSandboxCookieValue(tampered)).toBeNull()
    expect(verifySignedSandboxCookieValue('not-a-uuid.deadbeef')).toBeNull()
    expect(verifySignedSandboxCookieValue(null)).toBeNull()
  })

  it('restores session via HMAC-verified X-Sandbox-Session header when third-party cookies are blocked and uses Partitioned SameSite=None on HTTPS', () => {
    const { sessionId, cookieValue } = createSignedSandboxCookieValue()
    const req = new Request('http://localhost:3000/api/demo/tickets', {
      headers: {
        'x-sandbox-session': cookieValue,
        'x-forwarded-proto': 'https',
      },
    })
    const resolved = getOrCreateSandboxSessionFromRequest(req)
    expect(resolved.sessionId).toBe(sessionId)
    expect(resolved.isNew).toBe(false)

    const setCookie = buildSandboxSetCookieHeader(cookieValue, req)
    expect(setCookie).toContain('SameSite=None')
    expect(setCookie).toContain('Secure')
    expect(setCookie).toContain('Partitioned')
  })
})

describe('9-Step Security Pipeline (T012, T038)', () => {
  it('immediately rejects multipart/form-data with HTTP 415 FILE_UPLOAD_DISABLED_IN_DEMO', async () => {
    resetRateLimitStore()
    clearIdempotencyStore()

    const req = new Request('http://localhost:3000/api/demo/tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'multipart/form-data; boundary=----abc' },
      body: 'binary',
    })

    const res = await runMutatingGuard(req, {
      route: '/api/demo/tickets',
      schema: simpleSchema,
    })
    expect(res.ok).toBe(false)
    if (!res.ok) {
      expect(res.response.status).toBe(415)
      const json = (await res.response.json()) as { error: string }
      expect(json.error).toBe('FILE_UPLOAD_DISABLED_IN_DEMO')
    }
  })

  it('rejects honeypot-filled submissions with HTTP 400 BOT_DETECTED', async () => {
    resetRateLimitStore()
    clearIdempotencyStore()

    const req = new Request('http://localhost:3000/api/demo/tickets', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-real-ip': '198.51.100.10',
      },
      body: JSON.stringify({ location: 'Block A', website: 'https://spam.example' }),
    })

    const res = await runMutatingGuard(req, {
      route: '/api/demo/tickets',
      schema: simpleSchema,
    })
    expect(res.ok).toBe(false)
    if (!res.ok) {
      expect(res.response.status).toBe(400)
      const json = (await res.response.json()) as { error: string }
      expect(json.error).toBe('BOT_DETECTED')
    }
  })

  it('enforces 5 POST/min rate limit returning 429 + Retry-After: 60, while replaying Idempotency-Key BEFORE rate limit', async () => {
    resetRateLimitStore()
    clearIdempotencyStore()

    const { cookieValue } = createSignedSandboxCookieValue()
    const idemKey = randomUUID()
    const ip = '198.51.100.55'

    // 1st request with Idempotency-Key succeeds and caches 201 response
    const firstReq = new Request('http://localhost:3000/api/demo/tickets', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idemKey,
        'x-real-ip': ip,
        cookie: `sandbox_session_id=${encodeURIComponent(cookieValue)}`,
      },
      body: JSON.stringify({ location: 'Block B, Floor 2' }),
    })

    const first = await runMutatingGuard(firstReq, {
      route: '/api/demo/tickets',
      schema: simpleSchema,
      rateLimitScope: 'test_rl',
    })
    expect(first.ok).toBe(true)
    if (first.ok) {
      const response = first.respond(201, { ticketToken: 'abcd1234' })
      expect(response.status).toBe(201)
    }

    // Consume remaining 4 rate-limit slots (total 5)
    for (let i = 0; i < 4; i++) {
      const req = new Request('http://localhost:3000/api/demo/tickets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-real-ip': ip,
          cookie: `sandbox_session_id=${encodeURIComponent(cookieValue)}`,
        },
        body: JSON.stringify({ location: `Block ${i}` }),
      })
      const g = await runMutatingGuard(req, {
        route: '/api/demo/tickets',
        schema: simpleSchema,
        rateLimitScope: 'test_rl',
      })
      expect(g.ok).toBe(true)
    }

    // 6th fresh request triggers HTTP 429 + Retry-After: 60
    const sixthReq = new Request('http://localhost:3000/api/demo/tickets', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-real-ip': ip,
        cookie: `sandbox_session_id=${encodeURIComponent(cookieValue)}`,
      },
      body: JSON.stringify({ location: 'Block Overflow' }),
    })
    const sixth = await runMutatingGuard(sixthReq, {
      route: '/api/demo/tickets',
      schema: simpleSchema,
      rateLimitScope: 'test_rl',
    })
    expect(sixth.ok).toBe(false)
    if (!sixth.ok) {
      expect(sixth.response.status).toBe(429)
      expect(sixth.response.headers.get('Retry-After')).toBe('60')
    }

    // Replay of the 1st Idempotency-Key STILL returns cached 201 BEFORE Rate Limit (EC-6)!
    const replayReq = new Request('http://localhost:3000/api/demo/tickets', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idemKey,
        'x-real-ip': ip,
        cookie: `sandbox_session_id=${encodeURIComponent(cookieValue)}`,
      },
      body: JSON.stringify({ location: 'Block B, Floor 2' }),
    })
    const replay = await runMutatingGuard(replayReq, {
      route: '/api/demo/tickets',
      schema: simpleSchema,
      rateLimitScope: 'test_rl',
    })
    expect(replay.ok).toBe(false)
    if (!replay.ok) {
      expect(replay.response.status).toBe(201)
      expect(replay.response.headers.get('X-Idempotent-Replay')).toBe('true')
    }
  })

  it('rejects Zero-PII prohibited fields (name, phone, email, apartment) via strict schema', async () => {
    resetRateLimitStore()
    const req = new Request('http://localhost:3000/api/demo/tickets', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-real-ip': '198.51.100.77',
      },
      body: JSON.stringify({ location: 'Block A', phone: '+905551234567' }),
    })
    const res = await runMutatingGuard(req, {
      route: '/api/demo/tickets',
      schema: simpleSchema,
      rateLimitScope: 'test_pii',
    })
    expect(res.ok).toBe(false)
    if (!res.ok) {
      expect(res.response.status).toBe(400)
    }
  })
})

describe('Local TR <-> RU Simulator, EC-4 Fallback & Ticket FSM (T015, T016)', () => {
  it('simulates TR -> RU translation locally and flags isMachineTranslated', () => {
    const out = simulateDemoTranslation('Asansör arızası yarın giderildi', 'tr', 'ru')
    expect(out.isMachineTranslated).toBe(true)
    expect(out.translatedText.toLowerCase()).toContain('неисправность лифта')
  })

  it('falls back to original language cleanly when target translation is empty (EC-4)', () => {
    const resolved = resolveLocalizedField({
      uiLocale: 'ru',
      sourceLanguage: 'tr',
      textTr: 'Havuz bakımı',
      textRu: '',
    })
    expect(resolved.isFallbackToOriginal).toBe(true)
    expect(resolved.originalLanguage).toBe('tr')
    expect(resolved.text).toBe('Havuz bakımı')
  })

  it('validates 4-status ticket FSM transitions and 32-char hex token format', () => {
    expect(isValidTicketStatusTransition('RECEIVED', 'IN_PROGRESS')).toBe(true)
    expect(isValidTicketStatusTransition('IN_PROGRESS', 'RESPONDED')).toBe(true)
    expect(isValidTicketStatusTransition('RESPONDED', 'CLOSED')).toBe(true)
    expect(isValidTicketStatusTransition('CLOSED', 'RECEIVED')).toBe(false)

    expect(isValidTicketTokenFormat('11111111111111111111111111111101')).toBe(true)
    expect(isValidTicketTokenFormat('short-token')).toBe(false)
  })
})

describe('Reversible Migration up()/down() & Non-Blocking Pilot Alert (M1, T017)', () => {
  it('executes reversible up() and down() SQL migration statements', async () => {
    const executed: string[] = []
    const mockDb = {
      execute: vi.fn(async (sql: string) => {
        executed.push(sql)
      }),
    }
    await migrationUp(mockDb)
    await migrationDown(mockDb)

    expect(executed.some((s) => s.includes('CREATE TABLE IF NOT EXISTS idempotency_keys'))).toBe(true)
    expect(executed.some((s) => s.includes('DROP TABLE IF EXISTS idempotency_keys'))).toBe(true)
  })

  it('updates notificationStatus to FAILED without throwing when webhook fails', async () => {
    process.env.PILOT_ALERT_WEBHOOK_URL = 'https://webhook.invalid.local/hook'
    const updateMock = vi.fn(async () => ({}))
    const mockPayload = { update: updateMock } as unknown as Parameters<
      typeof dispatchPilotAlertAsync
    >[0]

    const failingFetch = vi.fn(async () => new Response('fail', { status: 503 }))
    const status = await dispatchPilotAlertAsync(
      mockPayload,
      {
        pilotRequestId: '1',
        referenceId: 'PLT-TEST01',
        companyOrComplexName: 'Test Site',
        city: 'Alanya',
        pilotTier: 'PAID',
        unitCount: 150,
      },
      failingFetch as unknown as typeof fetch,
    )

    expect(status).toBe('FAILED')
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'pilot-requests',
        id: '1',
        data: { notificationStatus: 'FAILED' },
      }),
    )
    delete process.env.PILOT_ALERT_WEBHOOK_URL
  })
})
