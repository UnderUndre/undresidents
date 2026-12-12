import { describe, expect, it } from 'vitest'
import {
  getCountryPack,
  validatePropertyCompliance,
  WAVE1_REGIONS,
} from '../src/core/country-packs/registry.js'
import { resolveEffectiveAutoExpireDays } from '../src/core/country-packs/types.js'
import {
  getProfilePolicy,
  validateAgentActivation,
  validatePageBlocksForProfile,
} from '../src/core/profile-engine.js'
import { redactForLog } from '../server/logger.js'
import { assertNoTelegramPhishing, PlatformStore } from '../server/store.js'
import type { PropertyRecord } from '../src/core/types.js'

describe('Wave 1 Country Packs — Compliance-as-a-Moat & Closing Cost Calculators', () => {
  it('registers all 6 Wave 1 jurisdictions (UAE, CY, ES, AM, TR, GE)', () => {
    const regions = [...WAVE1_REGIONS].sort()
    expect(regions).toEqual(['AM', 'CY', 'ES', 'GE', 'TR', 'UAE'])
    for (const region of WAVE1_REGIONS) {
      expect(getCountryPack(region).region).toBe(region)
    }
  })

  it('UAE: rejects missing Trakheesi/Madmoun QR and computes AED 500k Trustee boundary accurately', () => {
    const store = new PlatformStore()
    const uae = store.getTenantBySlug('dubai-meridian')!
    const pack = getCountryPack('UAE')
    const baseProp = store.properties.find((p) => p.tenantId === uae.id && p.visibility === 'public')!

    const invalidProp: PropertyRecord = structuredClone(baseProp)
    invalidProp.complianceMeta.uaeTrakheesiPermit = ''
    invalidProp.complianceMeta.uaeMadmounQrUrl = ''

    const check = validatePropertyCompliance({
      tenant: uae,
      property: invalidProp,
      agent: store.agents.find((a) => a.id === baseProp.agentId),
    })
    expect(check.valid).toBe(false)
    expect(check.issues.some((i) => i.code === 'UAE_MISSING_TRAKHEESI')).toBe(true)
    expect(check.issues.some((i) => i.code === 'UAE_MISSING_MADMOUN_QR')).toBe(true)

    const below500k = pack.calculateClosingCosts({
      priceAmount: 499999,
      currency: 'AED',
      transactionType: 'sale',
      commissionPayer: 'buyer',
    })
    const at500k = pack.calculateClosingCosts({
      priceAmount: 500000,
      currency: 'AED',
      transactionType: 'sale',
      commissionPayer: 'buyer',
    })

    const trusteeBelow = below500k.items.find((i) => i.key === 'trustee')!
    const trusteeAt = at500k.items.find((i) => i.key === 'trustee')!
    expect(trusteeBelow.amount).toBe(2100) // AED 2,000 + 5% VAT
    expect(trusteeAt.amount).toBe(4200) // AED 4,000 + 5% VAT
  })

  it('Spain: hard-blocks RDL 29/2026 tenant rental fee and missing CEE; supports autonomous ITP rates', () => {
    const store = new PlatformStore()
    const es = store.getTenantBySlug('levant-costa')!
    const pack = getCountryPack('ES')
    const baseProp = store.properties.find((p) => p.tenantId === es.id)!

    const badRent: PropertyRecord = structuredClone(baseProp)
    badRent.transactionType = 'rent'
    badRent.commissionAndRelocation.commissionPayer = 'tenant'
    badRent.complianceMeta.esEnergyCertRating = undefined

    const check = validatePropertyCompliance({ tenant: es, property: badRent })
    expect(check.valid).toBe(false)
    expect(check.issues.some((i) => i.code === 'ES_TENANT_FEE_ILLEGAL')).toBe(true)
    expect(check.issues.some((i) => i.code === 'ES_MISSING_CEE')).toBe(true)

    const valencia = pack.calculateClosingCosts({
      priceAmount: 400000,
      currency: 'EUR',
      transactionType: 'sale',
      commissionPayer: 'seller',
      options: { esAutonomousCommunity: 'valencia' },
    })
    const madrid = pack.calculateClosingCosts({
      priceAmount: 400000,
      currency: 'EUR',
      transactionType: 'sale',
      commissionPayer: 'seller',
      options: { esAutonomousCommunity: 'madrid' },
    })
    expect(valencia.items.find((i) => i.key === 'itp')!.amount).toBe(40000)
    expect(madrid.items.find((i) => i.key === 'itp')!.amount).toBe(24000)
  })

  it('Turkey: enforces EİDS verification, expiry, and <=4.0% commission ceiling', () => {
    const store = new PlatformStore()
    const tr = store.getTenantBySlug('bosphorus-key')!
    const pack = getCountryPack('TR')
    const baseProp = store.properties.find((p) => p.tenantId === tr.id)!

    const badTr: PropertyRecord = structuredClone(baseProp)
    badTr.complianceMeta.trEidsVerified = false
    badTr.complianceMeta.trEidsExpiryDate = '2025-01-01'
    badTr.commissionAndRelocation.commissionRatePercent = 4.5

    const check = validatePropertyCompliance({ tenant: tr, property: badTr })
    expect(check.valid).toBe(false)
    expect(check.issues.some((i) => i.code === 'TR_EIDS_UNVERIFIED')).toBe(true)
    expect(check.issues.some((i) => i.code === 'TR_EIDS_EXPIRED')).toBe(true)
    expect(check.issues.some((i) => i.code === 'TR_COMMISSION_CAP_EXCEEDED')).toBe(true)

    const trCosts = pack.calculateClosingCosts({
      priceAmount: 500000,
      currency: 'USD',
      transactionType: 'sale',
      commissionPayer: 'split_50_50',
    })
    expect(trCosts.items.find((i) => i.key === 'tapu_harci')!.amount).toBe(20000)
  })

  it('Cyprus, Armenia & Georgia: enforce Title Deed/VAT, E-Cadastre/Total Rooms, and NAPR non-agricultural land', () => {
    const store = new PlatformStore()

    // Cyprus
    const cyPack = getCountryPack('CY')
    const cyCosts5 = cyPack.calculateClosingCosts({
      priceAmount: 500000,
      currency: 'EUR',
      transactionType: 'sale',
      commissionPayer: 'seller',
      options: { cyVatRegime: 'vat_5_eligible' },
    })
    const cyCosts19 = cyPack.calculateClosingCosts({
      priceAmount: 500000,
      currency: 'EUR',
      transactionType: 'sale',
      commissionPayer: 'seller',
      options: { cyVatRegime: 'vat_19_standard' },
    })
    expect(cyCosts5.allInTotal).toBeLessThan(cyCosts19.allInTotal)

    // Armenia
    const am = store.getTenantBySlug('ararat-advisory')!
    const amProp = structuredClone(store.properties.find((p) => p.tenantId === am.id)!)
    amProp.trustAndCadastre.cadastralCode = ''
    amProp.totalRooms = undefined
    const amCheck = validatePropertyCompliance({ tenant: am, property: amProp })
    expect(amCheck.valid).toBe(false)
    expect(amCheck.issues.some((i) => i.code === 'AM_MISSING_CADASTRE')).toBe(true)
    expect(amCheck.issues.some((i) => i.code === 'AM_MISSING_TOTAL_ROOMS')).toBe(true)

    // Georgia
    const ge = store.getTenantBySlug('vera-tbilisi')!
    const gePack = getCountryPack('GE')
    const geLand = structuredClone(store.properties.find((p) => p.tenantId === ge.id)!)
    geLand.propertyType = 'land'
    geLand.trustAndCadastre.ownershipQuotaType = 'freehold_foreign'
    const geCheck = validatePropertyCompliance({ tenant: ge, property: geLand })
    expect(geCheck.valid).toBe(false)
    expect(geCheck.issues.some((i) => i.code === 'GE_NON_AGRI_REQUIRED')).toBe(true)

    const geCosts = gePack.calculateClosingCosts({
      priceAmount: 200000,
      currency: 'USD',
      transactionType: 'sale',
      commissionPayer: 'seller',
    })
    expect(geCosts.items.find((i) => i.key === 'transfer_tax')!.amount).toBe(0)
  })
})

describe('Strict 3-Profile Engine & Auto-Expiry Precedence', () => {
  it('blocks disallowed cross-profile blocks and caps solo_agent at 1 active agent', () => {
    const store = new PlatformStore()
    const urbanPolicy = getProfilePolicy('urban_agency')
    expect(urbanPolicy.maxHeroFilters).toBe(4)
    expect(urbanPolicy.allowVerticalFilterSidebar).toBe(false)

    const badSoloBlocks = validatePageBlocksForProfile({
      profile: 'solo_agent',
      blockSlugs: ['soloPortraitHero', 'privateExclusivesGate'],
    })
    expect(badSoloBlocks.valid).toBe(false)

    const badUrbanBlocks = validatePageBlocksForProfile({
      profile: 'urban_agency',
      blockSlugs: ['urbanMassSearchHero', 'verticalFilterSidebar'],
    })
    expect(badUrbanBlocks.valid).toBe(false)

    const soloTenant = store.getTenantBySlug('ararat-advisory')!
    const soloAgents = store.agents.filter((a) => a.tenantId === soloTenant.id)
    expect(
      validateAgentActivation({
        profile: 'solo_agent',
        existingAgents: soloAgents,
        willBeActive: true,
      }).valid,
    ).toBe(false)
    expect(
      validateAgentActivation({
        profile: 'urban_agency',
        existingAgents: soloAgents,
        willBeActive: true,
      }).valid,
    ).toBe(true)
  })

  it('resolves autoExpireDays strictly via property -> tenant -> CountryPack precedence', () => {
    const store = new PlatformStore()
    const uae = store.getTenantBySlug('dubai-meridian')!
    const pack = getCountryPack('UAE')
    const baseProp = structuredClone(store.properties.find((p) => p.tenantId === uae.id)!)

    baseProp.trustAndCadastre.autoExpireDays = 14
    expect(resolveEffectiveAutoExpireDays({ property: baseProp, tenant: uae, pack })).toBe(14)

    baseProp.trustAndCadastre.autoExpireDays = undefined
    expect(resolveEffectiveAutoExpireDays({ property: baseProp, tenant: uae, pack })).toBe(
      uae.legalConfig.autoExpireDays[baseProp.transactionType],
    )
  })
})

describe('Atomic Feeds, Zero-Lead-Drop Outbox, VOW NDA Isolation, Security & Zero Lock-In', () => {
  it('rolls back corrupted XML feeds atomically while preserving prior valid live XML', () => {
    const store = new PlatformStore()
    const uae = store.getTenantBySlug('dubai-meridian')!
    const before = store.feedStore.getLive(uae.slug, 'bayut.xml')!
    expect(before.payload).toContain('<Properties tenant="dubai-meridian"')
    expect(before.payload).toContain('<Permit_Number>')

    const corruptResult = store.feedStore.publishAtomically({
      tenant: uae,
      format: 'bayut.xml',
      properties: store.properties,
      injectCorruption: true,
    })
    expect(corruptResult.swapped).toBe(false)

    const after = store.feedStore.getLive(uae.slug, 'bayut.xml')!
    expect(after.etag).toBe(before.etag)
    expect(after.version).toBe(before.version)
  })

  it('retains 100% of leads during CRM outage and delivers them upon recovery', () => {
    const store = new PlatformStore()
    const uae = store.getTenantBySlug('dubai-meridian')!

    store.simulatedCrmOutage = true
    const lead = store.insertLeadAndEnqueue({
      tenant: uae,
      type: 'tour_request',
      contactName: 'Outage Test Client',
      email: 'outage@example.com',
      phoneE164: '+971501112233',
      originPageUrl: 'https://meridian.ae/prop-uae-1',
      disclosureVersionId: 'v2026-uae',
      tcpaWrittenConsent: true,
      gdprMarketingConsent: true,
      ip: '10.0.0.1',
      userAgent: 'Vitest',
    })
    expect(lead.crmSyncStatus).toBe('failed')

    store.simulatedCrmOutage = false
    const flushed = store.flushCrmOutbox()
    expect(flushed.synced).toBeGreaterThanOrEqual(1)
    expect(lead.crmSyncStatus).toBe('synced')
    expect(lead.crmExternalId).toBeTruthy()
  })

  it('enforces server-side VOW NDA isolation and Telegram anti-phishing guard', () => {
    const store = new PlatformStore()
    const uae = store.getTenantBySlug('dubai-meridian')!

    const pendingAuth = store.authenticatePrivateClient({
      tenantId: uae.id,
      email: 'pending@dubai-meridian.demo',
      password: 'DemoVault2026!',
    })
    expect(pendingAuth).not.toBeNull()
    expect(pendingAuth!.client.ndaApproved).toBe(false)

    const vipAuth = store.authenticatePrivateClient({
      tenantId: uae.id,
      email: 'vip@dubai-meridian.demo',
      password: 'DemoVault2026!',
    })
    expect(vipAuth).not.toBeNull()
    expect(vipAuth!.client.ndaApproved).toBe(true)

    expect(() => assertNoTelegramPhishing('Please enter your Telegram login code and SMS OTP')).toThrow(
      'TELEGRAM_ANTIPHISHING_BLOCKED',
    )
    expect(() => assertNoTelegramPhishing('https://t.me/MeridianDubaiBot?start=prop_DXB001')).not.toThrow()
  })

  it('executes GDPR DSR erasure preserving consent hashes, isolates tenant exports, and redacts PII in logs', () => {
    const store = new PlatformStore()
    const cy = store.getTenantBySlug('limassol-house')!

    const lead = store.insertLeadAndEnqueue({
      tenant: cy,
      type: 'private_consultation',
      contactName: 'Elena GDPR',
      email: 'elena.gdpr@example.com',
      phoneE164: '+35799112233',
      originPageUrl: 'https://limassolhouse.cy/',
      disclosureVersionId: 'v2026-cy',
      tcpaWrittenConsent: true,
      gdprMarketingConsent: true,
      ip: '192.168.1.50',
      userAgent: 'Vitest-UA',
    })
    const originalHash = lead.consentArtifact.exactDisclosureTextHash

    const dsr = store.executeGdprDsr({
      tenantId: cy.id,
      action: 'erase',
      subjectEmail: 'elena.gdpr@example.com',
    })
    expect(dsr.matchedLeads).toBe(1)
    expect(lead.email).toBeUndefined()
    expect(lead.phoneE164).toBeUndefined()
    expect(lead.contactName).toBe('[ERASED]')
    expect(lead.consentArtifact.exactDisclosureTextHash).toBe(originalHash)

    // Zero Lock-In Export Isolation
    const slice = store.exportTenantSlice('limassol-house') as {
      properties: PropertyRecord[]
      agents: Array<{ tenantId: string }>
    }
    expect(slice.properties.every((p) => p.tenantId === cy.id)).toBe(true)
    expect(slice.agents.every((a) => a.tenantId === cy.id)).toBe(true)

    // PII Redaction in structured logs
    const redacted = redactForLog({
      email: 'secret@client.com',
      phoneE164: '+971509998877',
      turnstileToken: 'tok_secret',
      nested: { authorization: 'Bearer abc', safeField: 'Dubai' },
    }) as Record<string, unknown>
    expect(redacted.email).toBe('[REDACTED]')
    expect(redacted.phoneE164).toBe('[REDACTED]')
    expect(redacted.turnstileToken).toBe('[REDACTED]')
    expect((redacted.nested as Record<string, unknown>).authorization).toBe('[REDACTED]')
    expect((redacted.nested as Record<string, unknown>).safeField).toBe('Dubai')
  })
})
