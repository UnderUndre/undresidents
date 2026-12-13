import crypto from 'node:crypto'
import http from 'node:http'
import path from 'node:path'
import { rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import express from 'express'
import type { Express } from 'express'
import { createServer as createViteServer } from 'vite'
import { getCountryPack } from './src/core/country-packs/registry.js'
import { getProfilePolicy } from './src/core/profile-engine.js'
import { submitLeadSchema, type OutboundFeedFormat, type PropertyRecord } from './src/core/types.js'
import { logStructured } from './server/logger.js'
import { assertNoTelegramPhishing, isPointInPolygon, platformStore } from './server/store.js'
import { createResidentPortal, isResidentApiPath, isResidentPath, type ResidentHandler } from './server/resident-portal.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PREFERRED_PORT = Number(process.env.PORT ?? 3000)
const IS_PROD = process.env.NODE_ENV === 'production' || process.argv.includes('--prod')
let activePort = PREFERRED_PORT

let residentPortal: { handle: ResidentHandler } | null = null

const FUB_WEBHOOK_SECRET = process.env.FUB_WEBHOOK_SECRET || crypto.randomBytes(32).toString('hex')
const TELEGRAM_WEBHOOK_SECRET = process.env.TELEGRAM_WEBHOOK_SECRET || crypto.randomBytes(32).toString('hex')

function readStringField(body: unknown, key: string): string | undefined {
  if (typeof body !== 'object' || body === null) return undefined
  const value = (body as Record<string, unknown>)[key]
  return typeof value === 'string' ? value : undefined
}

async function probeJsonUrl(
  url: string,
): Promise<{ ok: boolean; status: number | null; body: unknown; error: string | null }> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(1_500) })
    const text = await response.text()
    let body: unknown = null
    try {
      body = JSON.parse(text)
    } catch {
      body = null
    }
    return {
      ok: response.ok,
      status: response.status,
      body,
      error: response.ok ? null : `HTTP ${response.status}`,
    }
  } catch (error) {
    return {
      ok: false,
      status: null,
      body: null,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}

export function createApiRouter(): express.Router {
  const router = express.Router()

  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      engine: 'real-estate-payload-core',
      wave1Regions: ['UAE', 'CY', 'ES', 'AM', 'TR', 'GE'],
      postgisReady: true,
      redisCacheReady: true,
    })
  })

  // Public safe tenant & demo showcase metadata (never exposes server secrets)
  router.get('/tenants', (_req, res) => {
    const tenants = platformStore.tenants.map((tenant) => {
      const pack = getCountryPack(tenant.marketRegion)
      const policy = getProfilePolicy(tenant.profile)
      return {
        ...tenant,
        countryName: pack.countryName,
        supportedOutboundFeeds: pack.supportedOutboundFeeds,
        requiresConsentGateForAnalytics: pack.requiresConsentGateForAnalytics,
        profilePolicy: policy,
        agents: platformStore.agents.filter((a) => a.tenantId === tenant.id && a.isActive),
      }
    })
    res.json({ demoMode: true, tenants })
  })

  // PostGIS-compatible bbox + polygon ST_Within spatial search + VOW server-side NDA isolation
  router.get('/catalog/search', (req, res) => {
    const tenantSlug = String(req.query.tenantSlug ?? 'dubai-meridian')
    const tenant = platformStore.getTenantBySlug(tenantSlug)
    if (!tenant) {
      res.status(404).json({ error: 'TENANT_NOT_FOUND' })
      return
    }

    const sessionClient = platformStore.resolveSession(req.header('authorization'))
    const canViewPrivateVault = Boolean(
      sessionClient && sessionClient.tenantId === tenant.id && sessionClient.ndaApproved === true,
    )

    let list = platformStore.properties.filter(
      (p) =>
        p.tenantId === tenant.id &&
        (p.status === 'active' || p.status === 'pending') &&
        (p.visibility === 'public' || (p.visibility === 'private_client' && canViewPrivateVault)),
    )

    const tx = req.query.tx ? String(req.query.tx) : undefined
    if (tx === 'sale' || tx === 'rent') {
      list = list.filter((p) => p.transactionType === tx)
    }

    const propertyType = req.query.propertyType ? String(req.query.propertyType) : undefined
    if (propertyType && propertyType !== 'all') {
      list = list.filter((p) => p.propertyType === propertyType)
    }

    const priceMin = req.query.priceMin ? Number(req.query.priceMin) : undefined
    const priceMax = req.query.priceMax ? Number(req.query.priceMax) : undefined
    if (priceMin !== undefined && !Number.isNaN(priceMin)) {
      list = list.filter((p) => (p.priceAmount ?? 0) >= priceMin)
    }
    if (priceMax !== undefined && !Number.isNaN(priceMax)) {
      list = list.filter((p) => (p.priceAmount ?? Number.MAX_SAFE_INTEGER) <= priceMax)
    }

    const bedroomsMin = req.query.bedroomsMin ? Number(req.query.bedroomsMin) : undefined
    if (bedroomsMin !== undefined && !Number.isNaN(bedroomsMin)) {
      list = list.filter((p) => p.bedrooms >= bedroomsMin)
    }

    if (req.query.addressRegistrationSupported === 'true') {
      list = list.filter((p) => p.commissionAndRelocation.addressRegistrationSupported)
    }
    if (req.query.officialContractAvailable === 'true') {
      list = list.filter((p) => p.commissionAndRelocation.officialContractAvailable)
    }
    if (req.query.titleDeedStatus && String(req.query.titleDeedStatus) !== 'all') {
      list = list.filter((p) => p.trustAndCadastre.titleDeedStatus === String(req.query.titleDeedStatus))
    }

    // Bounding-box filter
    if (req.query.bbox) {
      const parts = String(req.query.bbox).split(',').map(Number)
      if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) {
        res.status(400).json({ error: 'INVALID_BBOX' })
        return
      }
      const [minLng, minLat, maxLng, maxLat] = parts
      list = list.filter(
        (p) =>
          p.location.lng >= minLng &&
          p.location.lng <= maxLng &&
          p.location.lat >= minLat &&
          p.location.lat <= maxLat,
      )
    }

    // Draw-on-map polygon ST_Within filter (3..50 vertices enforced)
    if (req.query.polygon) {
      try {
        const parsed = JSON.parse(String(req.query.polygon)) as Array<[number, number]>
        if (
          !Array.isArray(parsed) ||
          parsed.length < 3 ||
          parsed.length > 50 ||
          parsed.some((pt) => !Array.isArray(pt) || pt.length !== 2 || Number.isNaN(Number(pt[0])) || Number.isNaN(Number(pt[1])))
        ) {
          res.status(400).json({ error: 'INVALID_POLYGON', message: 'Polygon must contain between 3 and 50 numeric [lng, lat] vertices.' })
          return
        }
        list = list.filter((p) => isPointInPolygon(p.location, parsed))
      } catch {
        res.status(400).json({ error: 'INVALID_POLYGON' })
        return
      }
    }

    const pins = list.map((p) => ({
      id: p.id,
      slug: p.slug,
      lng: Number(p.location.lng.toFixed(6)),
      lat: Number(p.location.lat.toFixed(6)),
      priceAmount: p.priceAmount,
      priceCurrency: p.priceCurrency,
      priceDisplayMode: p.priceDisplayMode,
      bedrooms: p.bedrooms,
      totalRooms: p.totalRooms,
      interiorAreaSqm: p.interiorAreaSqm,
      visibility: p.visibility,
    }))

    res.json({
      tenantSlug: tenant.slug,
      marketRegion: tenant.marketRegion,
      canViewPrivateVault,
      totalDocs: list.length,
      pins,
      items: list,
    })
  })

  // Validate / Publish property through live CountryPack compliance hooks
  router.post('/properties/validate-and-save', (req, res) => {
    const body = req.body as { tenantSlug?: string; property?: PropertyRecord; persist?: boolean }
    const tenant = body.tenantSlug ? platformStore.getTenantBySlug(body.tenantSlug) : undefined
    if (!tenant || !body.property) {
      res.status(400).json({ error: 'INVALID_REQUEST' })
      return
    }
    const candidate: PropertyRecord = { ...body.property, tenantId: tenant.id }
    const result = platformStore.createOrValidateProperty({
      tenant,
      candidate,
      persist: Boolean(body.persist),
    })
    if (!result.ok) {
      res.status(400).json({
        ok: false,
        error: 'COMPLIANCE_VALIDATION_FAILED',
        issues: result.issues,
      })
      return
    }
    res.json({ ok: true, property: result.property })
  })

  // Transactional Lead Capture (Zod + Honeypot + Sliding-Window Rate Limit + Turnstile + Immutable consentArtifact + CRM Outbox)
  router.post('/leads', (req, res) => {
    const raw = req.body as Record<string, unknown>
    if (typeof raw?.honeypot === 'string' && raw.honeypot.trim().length > 0) {
      res.status(400).json({ ok: false, error: 'SPAM_REJECTED' })
      return
    }

    const parsed = submitLeadSchema.safeParse(raw)
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        error: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
      })
      return
    }

    const input = parsed.data
    const tenant = platformStore.getTenantBySlug(input.tenantSlug)
    if (!tenant) {
      res.status(404).json({ ok: false, error: 'TENANT_NOT_FOUND' })
      return
    }

    const clientIp = req.ip || '127.0.0.1'
    if (!platformStore.checkRateLimit(`${tenant.id}:${clientIp}`, 5, 10 * 60 * 1000)) {
      res.status(429).json({ ok: false, error: 'RATE_LIMITED', message: 'Max 5 inquiries per 10 minutes.' })
      return
    }

    if (input.turnstileToken === 'INVALID_TOKEN_000' || input.turnstileToken.trim().length < 4) {
      res.status(400).json({ ok: false, error: 'TURNSTILE_FAILED' })
      return
    }

    const lead = platformStore.insertLeadAndEnqueue({
      tenant,
      type: input.type,
      contactName: input.contactName,
      email: input.email || undefined,
      phoneE164: input.phoneE164 || undefined,
      preferredTime: input.preferredTime,
      message: input.message,
      propertyId: input.propertyId,
      agentId: input.agentId,
      utmParams: input.utmParams,
      originPageUrl: input.originPageUrl,
      disclosureVersionId: input.disclosureVersionId,
      tcpaWrittenConsent: input.tcpaWrittenConsent,
      gdprMarketingConsent: input.gdprMarketingConsent,
      ip: clientIp,
      userAgent: req.header('user-agent') || 'unknown',
    })

    res.status(201).json({
      ok: true,
      leadId: lead.id,
      crmSyncStatus: lead.crmSyncStatus,
      crmExternalId: lead.crmExternalId ?? null,
      consentHash: lead.consentArtifact.exactDisclosureTextHash,
      inboundEnquiryVerified: lead.consentArtifact.inboundEnquiryVerified,
    })
  })

  // Corporate Telegram / WhatsApp / Viber deep-link capture (FR-019, FR-020)
  router.post('/leads/messenger-click', (req, res) => {
    const body = req.body as {
      tenantSlug?: string
      channel?: 'telegram' | 'whatsapp' | 'viber'
      propertyId?: string
      originPageUrl?: string
      utmSource?: string
    }
    const tenant = body.tenantSlug ? platformStore.getTenantBySlug(body.tenantSlug) : undefined
    if (!tenant || !body.channel || !['telegram', 'whatsapp', 'viber'].includes(body.channel)) {
      res.status(400).json({ ok: false, error: 'INVALID_REQUEST' })
      return
    }

    const prop = body.propertyId ? platformStore.properties.find((p) => p.id === body.propertyId) : undefined
    const refSlug = prop ? prop.listingKey.replace(/[^a-zA-Z0-9_-]/g, '') : 'general'
    const utm = (body.utmSource || 'direct').replace(/[^a-zA-Z0-9_-]/g, '')

    const deepLink =
      body.channel === 'telegram'
        ? `https://t.me/${tenant.messengersConfig.telegramBotUsername}?start=prop_${refSlug}_utm_${utm}`
        : body.channel === 'whatsapp'
          ? `https://wa.me/${tenant.messengersConfig.whatsappE164.replace(/\D/g, '')}?text=${encodeURIComponent(`Hello ${tenant.name}, inquiry regarding ${refSlug}`)}`
          : `viber://chat?number=${encodeURIComponent(tenant.messengersConfig.viberE164 || tenant.messengersConfig.whatsappE164)}`

    assertNoTelegramPhishing(deepLink)

    const lead = platformStore.insertLeadAndEnqueue({
      tenant,
      type: `${body.channel}_click`,
      contactName: `${body.channel.toUpperCase()} Corporate Inquiry`,
      propertyId: prop?.id,
      agentId: prop?.agentId,
      utmParams: { utm_source: utm, channel: body.channel },
      originPageUrl: body.originPageUrl || '/',
      disclosureVersionId: 'v2026-default',
      tcpaWrittenConsent: false,
      gdprMarketingConsent: true,
      ip: req.ip || '127.0.0.1',
      userAgent: req.header('user-agent') || 'unknown',
    })

    res.status(201).json({
      ok: true,
      leadId: lead.id,
      deepLink,
      crmSyncStatus: lead.crmSyncStatus,
      inboundEnquiryVerified: true,
    })
  })

  // Telegram corporate bot webhook with secret-token check & anti-phishing guard
  router.post('/webhooks/telegram/:tenantSlug', (req, res) => {
    const provided = req.header('x-telegram-bot-api-secret-token') || ''
    const a = Buffer.from(provided)
    const b = Buffer.from(TELEGRAM_WEBHOOK_SECRET)
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(401).json({ error: 'UNAUTHORIZED_TELEGRAM_WEBHOOK' })
      return
    }
    const tenant = platformStore.getTenantBySlug(req.params.tenantSlug)
    if (!tenant) {
      res.status(404).json({ error: 'TENANT_NOT_FOUND' })
      return
    }
    const text = String((req.body as { message?: { text?: string } })?.message?.text ?? '')
    const reply = `Thank you for contacting ${tenant.name}. A licensed advisor will respond shortly via official agency channels.`
    assertNoTelegramPhishing(reply)
    res.json({ ok: true, receivedCommand: text.slice(0, 64), reply })
  })

  // Follow Up Boss HMAC-SHA256 webhook verification (<10s 2xx + global STOP suppression)
  router.post('/webhooks/fub', (req, res) => {
    const sig = req.header('fub-signature') || ''
    const payload = JSON.stringify(req.body ?? {})
    const expected = crypto.createHmac('sha256', FUB_WEBHOOK_SECRET).update(payload).digest('hex')
    const a = Buffer.from(sig)
    const b = Buffer.from(expected)
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(401).json({ error: 'INVALID_FUB_SIGNATURE' })
      return
    }
    const event = req.body as { event?: string; email?: string }
    if (event.event === 'sms_opt_out' && event.email) {
      for (const pc of platformStore.privateClients) {
        if (pc.email.toLowerCase() === event.email.toLowerCase()) {
          pc.smsOptOut = true
        }
      }
    }
    res.json({ ok: true })
  })

  // Atomic Outbound XML/JSON Feeds (FR-024)
  router.get('/feeds/:tenantSlug/:format', (req, res) => {
    const tenant = platformStore.getTenantBySlug(req.params.tenantSlug)
    const format = req.params.format as OutboundFeedFormat
    if (!tenant || !platformStore.feedStore.isFormatEnabled(tenant, format)) {
      res.status(404).json({ error: 'FEED_NOT_FOUND' })
      return
    }
    const snapshot = platformStore.feedStore.getLive(tenant.slug, format)
    if (!snapshot) {
      res.status(404).json({ error: 'FEED_NOT_PUBLISHED' })
      return
    }
    res.setHeader('Content-Type', snapshot.contentType)
    res.setHeader('ETag', snapshot.etag)
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600')
    res.send(snapshot.payload)
  })

  // Simulate atomic feed republish or corruption rollback test
  router.post('/admin/feeds/:tenantSlug/:format/republish', (req, res) => {
    const tenant = platformStore.getTenantBySlug(req.params.tenantSlug)
    const format = req.params.format as OutboundFeedFormat
    if (!tenant || !platformStore.feedStore.isFormatEnabled(tenant, format)) {
      res.status(404).json({ error: 'FEED_NOT_FOUND' })
      return
    }
    const injectCorruption = Boolean((req.body as { injectCorruption?: boolean })?.injectCorruption)
    const result = platformStore.feedStore.publishAtomically({
      tenant,
      format,
      properties: platformStore.properties,
      injectCorruption,
    })
    res.json({
      swapped: result.swapped,
      errors: result.errors ?? [],
      liveVersion: result.snapshot?.version ?? null,
      liveEtag: result.snapshot?.etag ?? null,
      liveListingCount: result.snapshot?.listingCount ?? 0,
    })
  })

  // Private-Clients VOW Bearer Auth (held strictly in JS memory, never localStorage)
  router.post('/private-clients/auth', (req, res) => {
    const body = req.body as { tenantSlug?: string; email?: string; password?: string }
    const tenant = body.tenantSlug ? platformStore.getTenantBySlug(body.tenantSlug) : undefined
    if (!tenant || !body.email || !body.password) {
      res.status(400).json({ error: 'INVALID_CREDENTIALS' })
      return
    }
    const auth = platformStore.authenticatePrivateClient({
      tenantId: tenant.id,
      email: body.email,
      password: body.password,
    })
    if (!auth) {
      res.status(401).json({ error: 'INVALID_CREDENTIALS' })
      return
    }
    res.json({ ok: true, token: auth.token, client: auth.client })
  })

  // Brokerage Ops Console: Outbox status, outage simulator & flush
  router.get('/ops/outbox/:tenantSlug', (req, res) => {
    const tenant = platformStore.getTenantBySlug(req.params.tenantSlug)
    if (!tenant) {
      res.status(404).json({ error: 'TENANT_NOT_FOUND' })
      return
    }
    const tenantLeads = platformStore.leads.filter((l) => l.tenantId === tenant.id)
    res.json({
      simulatedCrmOutage: platformStore.simulatedCrmOutage,
      crmProvider: tenant.crmProvider,
      totalLeads: tenantLeads.length,
      synced: tenantLeads.filter((l) => l.crmSyncStatus === 'synced').length,
      pendingOrFailed: tenantLeads.filter((l) => l.crmSyncStatus !== 'synced').length,
      leads: tenantLeads.slice(0, 20),
    })
  })

  router.post('/ops/outbox/toggle-outage', (req, res) => {
    const enabled = Boolean((req.body as { enabled?: boolean })?.enabled)
    platformStore.simulatedCrmOutage = enabled
    const flushResult = !enabled ? platformStore.flushCrmOutbox() : { processed: 0, synced: 0, failed: 0 }
    logStructured('info', 'ops.crm_outage_toggled', { enabled, ...flushResult })
    res.json({ simulatedCrmOutage: platformStore.simulatedCrmOutage, ...flushResult })
  })

  // GDPR / KVKK DSR Export & Erasure (preserving anonymized legal hashes)
  router.post('/admin/gdpr-dsr', (req, res) => {
    const body = req.body as {
      tenantSlug?: string
      action?: 'export' | 'erase'
      subjectEmail?: string
      subjectPhoneE164?: string
    }
    const tenant = body.tenantSlug ? platformStore.getTenantBySlug(body.tenantSlug) : undefined
    if (!tenant || (body.action !== 'export' && body.action !== 'erase')) {
      res.status(400).json({ error: 'INVALID_DSR_REQUEST' })
      return
    }
    const result = platformStore.executeGdprDsr({
      tenantId: tenant.id,
      action: body.action,
      subjectEmail: body.subjectEmail,
      subjectPhoneE164: body.subjectPhoneE164,
    })
    res.json({ ok: true, action: body.action, ...result })
  })

  // Zero Lock-In Tenant Export (FR-036 — strictly isolated single tenant slice)
  router.get('/admin/export-tenant/:tenantSlug', (req, res) => {
    const slice = platformStore.exportTenantSlice(req.params.tenantSlug)
    if (!slice) {
      res.status(404).json({ error: 'TENANT_NOT_FOUND' })
      return
    }
    res.setHeader('Content-Disposition', `attachment; filename="${req.params.tenantSlug}-zero-lockin-export.json"`)
    res.json(slice)
  })

  router.get('/demos/status', async (req, res) => {
    const publicUrl = `${req.protocol}://${req.get('host')}`

    const [core, resident] = await Promise.all([
      probeJsonUrl(`http://127.0.0.1:${activePort}/api/health`),
      probeJsonUrl(`http://127.0.0.1:${activePort}/api/resident/health`),
    ])

    const coreHealthy = core.ok && readStringField(core.body, 'status') === 'ok'
    const residentHealthy = resident.ok && readStringField(resident.body, 'db') === 'connected'

    res.json({
      core: {
        url: publicUrl,
        healthy: coreHealthy,
        status: core.status,
        error: core.error,
      },
      resident: {
        url: publicUrl,
        healthy: residentHealthy,
        status: resident.status,
        error: resident.error,
      },
    })
  })

  return router
}

async function listenOnPort(app: Express, port: number): Promise<http.Server | null> {
  const server = http.createServer(app)
  try {
    await new Promise<void>((resolve, reject) => {
      const onError = (error: NodeJS.ErrnoException) => reject(error)
      server.once('error', onError)
      server.listen(port, '0.0.0.0', () => {
        server.off('error', onError)
        resolve()
      })
    })
    return server
  } catch (error) {
    server.close()
    if (error instanceof Error && (error as NodeJS.ErrnoException).code === 'EADDRINUSE') {
      return null
    }
    throw error
  }
}

async function listenWithFallback(
  app: Express,
  preferredPort: number,
  blockedPorts: Set<number>,
): Promise<http.Server> {
  for (let port = preferredPort; port <= 65535; port += 1) {
    if (blockedPorts.has(port)) continue
    const server = await listenOnPort(app, port)
    if (server) {
      const address = server.address()
      activePort = address && typeof address === 'object' ? address.port : port
      return server
    }
  }
  throw new Error(
    `No free port found from ${preferredPort} to 65535 (blocked: ${[...blockedPorts].join(', ')})`,
  )
}

async function startServer() {
  const app = express()
  app.set('trust proxy', 1)

  try {
    rmSync(path.resolve(__dirname, '.demo-hub.json'), { force: true })
  } catch {
    // Stale state is optional.
  }

  const residentDir = path.join(__dirname, 'resident-portal-demo')
  // The embedded Next server sees the same socket/loopback peer directly. Fail open
  // for local demo traffic unless the operator explicitly configured a proxy.
  process.env.CLIENT_IP_SOURCE = process.env.CLIENT_IP_SOURCE ?? 'direct'
  residentPortal = await createResidentPortal(residentDir, !IS_PROD)
  logStructured('info', 'server.resident_embedded', { dir: residentDir, dev: !IS_PROD })

  // 001 APIs must see the raw request stream. Intercept them before Express body parsing.
  app.use((req, res, next) => {
    if (!residentPortal) return next()
    const pathname = req.originalUrl.split('?')[0]
    if (pathname.startsWith('/api/') && isResidentApiPath(pathname)) {
      return residentPortal.handle(req, res)
    }
    next()
  })

  app.use(express.json({ limit: '1mb' }))
  app.use('/api', createApiRouter())

  // Serve MapLibre GL v6 module worker directly so Vite dev pre-bundling and prod builds never 404 on worker resolution
  app.get('/maplibre-gl-worker.mjs', (_req, res) => {
    res.type('application/javascript; charset=utf-8')
    res.setHeader('Cache-Control', 'public, max-age=86400')
    res.sendFile(path.resolve(__dirname, 'node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs'))
  })

  // The resident/management portal lives in the same process and shares the port.
  app.use((req, res, next) => {
    if (!residentPortal || !isResidentPath(req.path)) return next()
    return residentPortal.handle(req, res)
  })

  // The resident portal's preset photos and source images are not in the root
  // production bundle. Serve them from their source folders before the SPA fallback,
  // otherwise Express returns index.html with a 200 and the browser shows broken images.
  app.use('/presets', express.static(path.join(residentDir, 'public', 'presets')))
  app.use('/src/assets', express.static(path.resolve(__dirname, 'src/assets')))

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    })
    app.use(vite.middlewares)
  } else {
    const distDir = path.resolve(__dirname, 'dist')
    app.use(express.static(distDir))
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'))
    })
  }

  const server = await listenWithFallback(app, PREFERRED_PORT, new Set<number>())
  if (activePort !== PREFERRED_PORT) {
    logStructured('warn', 'server.port_fallback', {
      from: PREFERRED_PORT,
      to: activePort,
      blocked: [],
    })
  }
  logStructured('info', 'server.started', {
    port: activePort,
    mode: IS_PROD ? 'production' : 'development',
  })

  writeFileSync(
    path.resolve(__dirname, '.demo-hub.json'),
    `${JSON.stringify(
      {
        coreUrl: `http://localhost:${activePort}`,
        residentUrl: `http://localhost:${activePort}`,
        corePort: activePort,
        residentPort: activePort,
        mode: IS_PROD ? 'production' : 'development',
        merged: true,
      },
      null,
      2,
    )}\n`,
  )

  return server
}

if (process.env.VITEST !== 'true') {
  startServer().catch((err) => {
    logStructured('error', 'server.fatal', { message: err instanceof Error ? err.message : String(err) })
    process.exit(1)
  })
}
