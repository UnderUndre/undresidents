import crypto from 'node:crypto'
import { getCountryPack, validatePropertyCompliance } from '../src/core/country-packs/registry.js'
import { resolveEffectiveAutoExpireDays } from '../src/core/country-packs/types.js'
import { validateAgentActivation } from '../src/core/profile-engine.js'
import type {
  AgentRecord,
  LeadRecord,
  OutboundFeedFormat,
  PropertyRecord,
  TenantRecord,
} from '../src/core/types.js'
import { AtomicFeedStore } from './feeds.js'
import { logStructured } from './logger.js'
import { SEED_AGENTS, SEED_PROPERTIES, SEED_TENANTS } from './seed.js'

export interface PrivateClientRecord {
  id: string
  tenantId: string
  email: string
  fullName: string
  passwordSalt: string
  passwordHash: string
  ndaApproved: boolean
  ndaSignedAt?: string
  smsOptOut: boolean
  favorites: string[]
}

export interface SessionEntry {
  token: string
  clientId: string
  tenantId: string
  expiresAt: number
}

const DISCLOSURE_VERSIONS: Record<string, string> = {
  'v2026-default':
    'By submitting this inquiry, I explicitly request contact from the licensed agency regarding this property (inbound enquiry verified for DLD Circular 02-2026 / GDPR / KVKK / TCPA audit).',
}

export function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt ?? crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, actualSalt, 32).toString('hex')
  return { salt: actualSalt, hash: derived }
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 32)
  const expected = Buffer.from(expectedHash, 'hex')
  if (derived.length !== expected.length) return false
  return crypto.timingSafeEqual(derived, expected)
}

export function isPointInPolygon(point: { lng: number; lat: number }, polygon: Array<[number, number]>): boolean {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0]
    const yi = polygon[i][1]
    const xj = polygon[j][0]
    const yj = polygon[j][1]
    const intersect =
      yi > point.lat !== yj > point.lat &&
      point.lng < ((xj - xi) * (point.lat - yi)) / (yj - yi || 1e-12) + xi
    if (intersect) inside = !inside
  }
  return inside
}

const PHISHING_PATTERN =
  /(https?:\/\/[^\s]*(pay|deposit|checkout|stripe|binance|usdt|wallet)|iban|wire\s+deposit|crypto\s+transfer|login\s+code|sms\s+otp|verification\s+code)/i

export function assertNoTelegramPhishing(outboundMessage: string): void {
  if (PHISHING_PATTERN.test(outboundMessage)) {
    throw new Error('TELEGRAM_ANTIPHISHING_BLOCKED: External payment links, deposit requests, or login/OTP prompts are prohibited inside Telegram bot flows.')
  }
}

export class PlatformStore {
  public tenants: TenantRecord[] = structuredClone(SEED_TENANTS)
  public agents: AgentRecord[] = structuredClone(SEED_AGENTS)
  public properties: PropertyRecord[] = structuredClone(SEED_PROPERTIES)
  public leads: LeadRecord[] = []
  public privateClients: PrivateClientRecord[] = []
  public sessions = new Map<string, SessionEntry>()
  public feedStore = new AtomicFeedStore()

  // Sliding-window rate limit buckets: key -> timestamps[]
  private rateBuckets = new Map<string, number[]>()

  // Outbox outage simulator toggle for QA verification (NFR-005 / TC-REPC-035)
  public simulatedCrmOutage = false

  constructor() {
    this.seedInitialFeeds()
    this.seedDemoPrivateClients()
  }

  private seedDemoPrivateClients(): void {
    // Seed non-secret demo accounts for interactive VOW testing (unapproved vs NDA-approved)
    const demoPass = hashPassword('DemoVault2026!')
    for (const tenant of this.tenants) {
      this.privateClients.push({
        id: `pc-vip-${tenant.id}`,
        tenantId: tenant.id,
        email: `vip@${tenant.slug}.demo`,
        fullName: 'Elena Voronova (NDA Verified)',
        passwordSalt: demoPass.salt,
        passwordHash: demoPass.hash,
        ndaApproved: true,
        ndaSignedAt: new Date().toISOString(),
        smsOptOut: false,
        favorites: [],
      })
      this.privateClients.push({
        id: `pc-pending-${tenant.id}`,
        tenantId: tenant.id,
        email: `pending@${tenant.slug}.demo`,
        fullName: 'Pending Investor (No NDA)',
        passwordSalt: demoPass.salt,
        passwordHash: demoPass.hash,
        ndaApproved: false,
        smsOptOut: false,
        favorites: [],
      })
    }
  }

  public seedInitialFeeds(): void {
    for (const tenant of this.tenants) {
      const pack = getCountryPack(tenant.marketRegion)
      for (const format of pack.supportedOutboundFeeds) {
        this.feedStore.publishAtomically({
          tenant,
          format,
          properties: this.properties,
        })
      }
    }
  }

  public getTenantBySlug(slug: string): TenantRecord | undefined {
    return this.tenants.find((t) => t.slug === slug)
  }

  public getTenantById(id: string): TenantRecord | undefined {
    return this.tenants.find((t) => t.id === id)
  }

  public resolveSession(authHeader?: string): PrivateClientRecord | null {
    if (!authHeader?.startsWith('Bearer ')) return null
    const token = authHeader.slice(7).trim()
    const session = this.sessions.get(token)
    if (!session || session.expiresAt < Date.now()) {
      if (session) this.sessions.delete(token)
      return null
    }
    return this.privateClients.find((c) => c.id === session.clientId) ?? null
  }

  public authenticatePrivateClient(args: {
    tenantId: string
    email: string
    password: string
  }): { token: string; client: Omit<PrivateClientRecord, 'passwordHash' | 'passwordSalt'> } | null {
    const client = this.privateClients.find(
      (c) => c.tenantId === args.tenantId && c.email.toLowerCase() === args.email.trim().toLowerCase(),
    )
    if (!client) return null
    if (!verifyPassword(args.password, client.passwordSalt, client.passwordHash)) return null
    const token = crypto.randomBytes(32).toString('hex')
    this.sessions.set(token, {
      token,
      clientId: client.id,
      tenantId: client.tenantId,
      expiresAt: Date.now() + 1000 * 60 * 60 * 4,
    })
    const { passwordHash: _h, passwordSalt: _s, ...safeClient } = client
    return { token, client: safeClient }
  }

  public checkRateLimit(key: string, maxRequests = 5, windowMs = 10 * 60 * 1000): boolean {
    const now = Date.now()
    const recent = (this.rateBuckets.get(key) ?? []).filter((ts) => now - ts < windowMs)
    if (recent.length >= maxRequests) {
      this.rateBuckets.set(key, recent)
      return false
    }
    recent.push(now)
    this.rateBuckets.set(key, recent)
    return true
  }

  public resetRateLimit(key?: string): void {
    if (key) {
      this.rateBuckets.delete(key)
    } else {
      this.rateBuckets.clear()
    }
  }

  public createOrValidateProperty(args: {
    tenant: TenantRecord
    candidate: PropertyRecord
    persist?: boolean
  }): { ok: boolean; property?: PropertyRecord; issues?: ReturnType<typeof validatePropertyCompliance>['issues'] } {
    const agent = this.agents.find((a) => a.id === args.candidate.agentId && a.tenantId === args.tenant.id)
    const validation = validatePropertyCompliance({
      property: args.candidate,
      tenant: args.tenant,
      agent,
    })
    if (!validation.valid) {
      return { ok: false, issues: validation.issues }
    }
    if (args.persist) {
      const idx = this.properties.findIndex((p) => p.id === args.candidate.id)
      if (idx >= 0) {
        this.properties[idx] = args.candidate
      } else {
        this.properties.push(args.candidate)
      }
      // Republish enabled feeds atomically
      const pack = getCountryPack(args.tenant.marketRegion)
      for (const fmt of pack.supportedOutboundFeeds) {
        this.feedStore.publishAtomically({ tenant: args.tenant, format: fmt, properties: this.properties })
      }
    }
    return { ok: true, property: args.candidate }
  }

  public addAgent(tenant: TenantRecord, candidate: AgentRecord): { ok: boolean; error?: string; agent?: AgentRecord } {
    const existing = this.agents.filter((a) => a.tenantId === tenant.id)
    const check = validateAgentActivation({
      profile: tenant.profile,
      existingAgents: existing,
      candidateAgentId: candidate.id,
      willBeActive: candidate.isActive,
    })
    if (!check.valid) return { ok: false, error: check.error }
    this.agents.push(candidate)
    return { ok: true, agent: candidate }
  }

  public insertLeadAndEnqueue(args: {
    tenant: TenantRecord
    type: LeadRecord['type']
    contactName: string
    email?: string
    phoneE164?: string
    preferredTime?: string
    message?: string
    propertyId?: string
    agentId?: string
    utmParams?: Record<string, string>
    originPageUrl: string
    disclosureVersionId: string
    tcpaWrittenConsent: boolean
    gdprMarketingConsent: boolean
    ip: string
    userAgent: string
  }): LeadRecord {
    const disclosureText =
      DISCLOSURE_VERSIONS[args.disclosureVersionId] ?? DISCLOSURE_VERSIONS['v2026-default']
    const exactDisclosureTextHash = crypto.createHash('sha256').update(disclosureText).digest('hex')

    const lead: LeadRecord = {
      id: `lead-${crypto.randomUUID().slice(0, 8)}`,
      tenantId: args.tenant.id,
      type: args.type,
      contactName: args.contactName,
      email: args.email || undefined,
      phoneE164: args.phoneE164 || undefined,
      preferredTime: args.preferredTime,
      message: args.message,
      propertyId: args.propertyId,
      agentId: args.agentId,
      utmParams: args.utmParams,
      consentArtifact: Object.freeze({
        ip: args.ip,
        userAgent: args.userAgent,
        timestamp: new Date().toISOString(),
        exactDisclosureTextHash,
        tcpaWrittenConsent: args.tcpaWrittenConsent,
        gdprMarketingConsent: args.gdprMarketingConsent,
        inboundEnquiryVerified: true,
        originPageUrl: args.originPageUrl,
      }),
      crmSyncStatus: 'pending',
      crmAttemptCount: 0,
      createdAt: new Date().toISOString(),
    }

    // Step 1: Transactional persistence first (0 dropped leads)
    this.leads.unshift(lead)
    logStructured('info', 'lead.persisted', {
      leadId: lead.id,
      tenantId: lead.tenantId,
      type: lead.type,
      email: lead.email,
      phoneE164: lead.phoneE164,
      ip: args.ip,
    })

    // Step 2: Process crm-outbox delivery immediately or keep queued on CRM outage
    this.processOutboxForLead(lead, args.tenant)
    return lead
  }

  public processOutboxForLead(lead: LeadRecord, tenant: TenantRecord): boolean {
    lead.crmAttemptCount += 1
    if (this.simulatedCrmOutage) {
      lead.crmSyncStatus = 'failed'
      lead.crmLastError = `503 Service Unavailable from ${tenant.crmProvider} — queued for exponential retry`
      return false
    }
    lead.crmSyncStatus = 'synced'
    lead.crmExternalId = `${tenant.crmProvider.toUpperCase()}-${lead.id.slice(-6).toUpperCase()}`
    lead.crmLastError = undefined
    return true
  }

  public flushCrmOutbox(tenantId?: string): { processed: number; synced: number; failed: number } {
    let processed = 0
    let synced = 0
    let failed = 0
    for (const lead of this.leads) {
      if (tenantId && lead.tenantId !== tenantId) continue
      if (lead.crmSyncStatus === 'synced') continue
      const tenant = this.getTenantById(lead.tenantId)
      if (!tenant) continue
      processed += 1
      const delivered = this.processOutboxForLead(lead, tenant)
      if (delivered) synced += 1
      else failed += 1
    }
    return { processed, synced, failed }
  }

  public runAutoExpiryJob(referenceNow = new Date()): { expiredIds: string[] } {
    const expiredIds: string[] = []
    for (const prop of this.properties) {
      if (prop.status !== 'active') continue
      const tenant = this.getTenantById(prop.tenantId)
      if (!tenant) continue
      const pack = getCountryPack(tenant.marketRegion)
      const effectiveDays = resolveEffectiveAutoExpireDays({ property: prop, tenant, pack })
      const verifiedMs = new Date(prop.trustAndCadastre.lastVerifiedAt).getTime()
      const ageMs = referenceNow.getTime() - verifiedMs
      if (ageMs > effectiveDays * 24 * 60 * 60 * 1000) {
        prop.status = 'expired'
        expiredIds.push(prop.id)
      }
    }
    return { expiredIds }
  }

  public executeGdprDsr(args: {
    tenantId: string
    action: 'export' | 'erase'
    subjectEmail?: string
    subjectPhoneE164?: string
  }): { matchedLeads: number; leads: LeadRecord[] } {
    const emailNorm = args.subjectEmail?.trim().toLowerCase()
    const phoneNorm = args.subjectPhoneE164?.trim()
    const matches = this.leads.filter(
      (lead) =>
        lead.tenantId === args.tenantId &&
        ((emailNorm && lead.email?.toLowerCase() === emailNorm) ||
          (phoneNorm && lead.phoneE164 === phoneNorm)),
    )

    if (args.action === 'erase') {
      const now = new Date().toISOString()
      for (const lead of matches) {
        lead.contactName = '[ERASED]'
        lead.email = undefined
        lead.phoneE164 = undefined
        lead.message = undefined
        lead.anonymizedAt = now
        // Preserve anonymized legal consent hash, timestamp & inboundEnquiryVerified
        lead.consentArtifact = Object.freeze({
          ...lead.consentArtifact,
          ip: '[ERASED]',
          userAgent: '[ERASED]',
        })
      }
    }

    return { matchedLeads: matches.length, leads: matches }
  }

  public exportTenantSlice(tenantSlug: string): Record<string, unknown> | null {
    const tenant = this.getTenantBySlug(tenantSlug)
    if (!tenant) return null
    return {
      exportedAt: new Date().toISOString(),
      zeroLockInSlaVersion: 'v2.1',
      tenant,
      agents: this.agents.filter((a) => a.tenantId === tenant.id),
      properties: this.properties.filter((p) => p.tenantId === tenant.id),
      leads: this.leads.filter((l) => l.tenantId === tenant.id),
      feeds: getCountryPack(tenant.marketRegion).supportedOutboundFeeds.map((fmt: OutboundFeedFormat) => ({
        format: fmt,
        etag: this.feedStore.getLive(tenant.slug, fmt)?.etag ?? null,
      })),
    }
  }
}

export const platformStore = new PlatformStore()
