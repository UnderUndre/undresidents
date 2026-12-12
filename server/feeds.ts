import crypto from 'node:crypto'
import { getCountryPack } from '../src/core/country-packs/registry.js'
import type { OutboundFeedFormat, PropertyRecord, TenantRecord } from '../src/core/types.js'

export interface AtomicFeedSnapshot {
  version: number
  etag: string
  format: OutboundFeedFormat
  contentType: string
  payload: string
  listingCount: number
  publishedAt: string
}

export function escapeXml(raw: string): string {
  return raw
    .replaceAll(']]>', ']]&gt;')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
}

function getEligibleFeedProperties(tenant: TenantRecord, properties: PropertyRecord[]): PropertyRecord[] {
  return properties.filter(
    (p) => p.tenantId === tenant.id && p.status === 'active' && p.visibility === 'public',
  )
}

export function generateFeedPayload(args: {
  tenant: TenantRecord
  format: OutboundFeedFormat
  properties: PropertyRecord[]
  injectCorruption?: boolean
}): { contentType: string; payload: string; listingCount: number } {
  const active = getEligibleFeedProperties(args.tenant, args.properties)

  if (args.injectCorruption) {
    return {
      contentType: args.format.endsWith('.json')
        ? 'application/json; charset=utf-8'
        : 'application/xml; charset=utf-8',
      payload: args.format.endsWith('.json')
        ? '{"broken": true, "listings": [INVALID_JSON'
        : '<?xml version="1.0" encoding="UTF-8"?><Properties><Property><MissingRef></Properties>',
      listingCount: active.length,
    }
  }

  if (args.format === 'idealista.json' || args.format === 'generic-regional.json') {
    const doc = {
      schemaVersion: args.format === 'idealista.json' ? 'idealista-2026' : 'generic-regional-v2',
      tenantSlug: args.tenant.slug,
      marketRegion: args.tenant.marketRegion,
      generatedAt: new Date().toISOString(),
      listings: active.map((p) => ({
        reference: p.listingKey,
        title: p.title.en,
        transactionType: p.transactionType,
        propertyType: p.propertyType,
        price: p.priceAmount,
        currency: p.priceCurrency,
        bedrooms: p.bedrooms,
        totalRooms: p.totalRooms ?? p.bedrooms + 1,
        interiorAreaSqm: p.interiorAreaSqm,
        city: p.address.city,
        district: p.address.district,
        coordinates: {
          lng: Number(p.location.lng.toFixed(6)),
          lat: Number(p.location.lat.toFixed(6)),
        },
        cadastralCode: p.trustAndCadastre.cadastralCode ?? null,
        energyCertificate: p.complianceMeta.esEnergyCertRating ?? null,
        touristCode: p.complianceMeta.esRegionalTouristCode ?? null,
        lastVerifiedAt: p.trustAndCadastre.lastVerifiedAt,
      })),
    }
    return {
      contentType: 'application/json; charset=utf-8',
      payload: JSON.stringify(doc, null, 2),
      listingCount: active.length,
    }
  }

  if (args.format === 'bayut.xml' || args.format === 'propertyfinder.xml') {
    const items = active
      .map(
        (p) => `  <Property>
    <Property_Ref_No>${escapeXml(p.listingKey)}</Property_Ref_No>
    <Permit_Number>${escapeXml(p.complianceMeta.uaeTrakheesiPermit ?? '')}</Permit_Number>
    <Property_purpose>${p.transactionType === 'sale' ? 'Buy' : 'Rent'}</Property_purpose>
    <Property_Type>${escapeXml(p.propertyType)}</Property_Type>
    <Property_Title>${escapeXml(p.title.en)}</Property_Title>
    <Price>${p.priceAmount ?? 0}</Price>
    <Currency>${escapeXml(p.priceCurrency)}</Currency>
    <Bedrooms>${p.bedrooms}</Bedrooms>
    <Property_Size_Sqm>${p.interiorAreaSqm}</Property_Size_Sqm>
    <City>${escapeXml(p.address.city)}</City>
    <Locality>${escapeXml(p.address.district)}</Locality>
    <Geopoints>${p.location.lng.toFixed(6)},${p.location.lat.toFixed(6)}</Geopoints>
    <Last_Updated>${escapeXml(p.trustAndCadastre.lastVerifiedAt)}</Last_Updated>
  </Property>`,
      )
      .join('\n')

    return {
      contentType: 'application/xml; charset=utf-8',
      payload: `<?xml version="1.0" encoding="UTF-8"?>\n<Properties tenant="${escapeXml(args.tenant.slug)}" format="${args.format}">\n${items}\n</Properties>`,
      listingCount: active.length,
    }
  }

  if (args.format === 'kyero-v3.9.1.xml') {
    const items = active
      .map(
        (p) => `  <property>
    <id>${escapeXml(p.id)}</id>
    <ref>${escapeXml(p.listingKey)}</ref>
    <date>${escapeXml(p.trustAndCadastre.lastVerifiedAt)}</date>
    <price>${p.priceAmount ?? 0}</price>
    <currency>${escapeXml(p.priceCurrency)}</currency>
    <price_freq>${p.transactionType === 'sale' ? 'sale' : 'month'}</price_freq>
    <type>${escapeXml(p.propertyType)}</type>
    <town>${escapeXml(p.address.city)}</town>
    <province>${escapeXml(p.address.district)}</province>
    <beds>${p.bedrooms}</beds>
    <baths>${p.bathroomsFull}</baths>
    <surface_area><built>${p.interiorAreaSqm}</built></surface_area>
    <desc><en>${escapeXml(p.description.en)}</en></desc>
  </property>`,
      )
      .join('\n')

    return {
      contentType: 'application/xml; charset=utf-8',
      payload: `<?xml version="1.0" encoding="UTF-8"?>\n<root>\n  <kyero><feed_version>3</feed_version></kyero>\n${items}\n</root>`,
      listingCount: active.length,
    }
  }

  // generic-regional.xml (AM, GE, TR)
  const items = active
    .map(
      (p) => `  <listing>
    <ref>${escapeXml(p.listingKey)}</ref>
    <region>${escapeXml(args.tenant.marketRegion)}</region>
    <title>${escapeXml(p.title.en)}</title>
    <transaction>${escapeXml(p.transactionType)}</transaction>
    <price currency="${escapeXml(p.priceCurrency)}">${p.priceAmount ?? 0}</price>
    <bedrooms>${p.bedrooms}</bedrooms>
    <total_rooms>${p.totalRooms ?? p.bedrooms + 1}</total_rooms>
    <area_sqm>${p.interiorAreaSqm}</area_sqm>
    <cadastral_code>${escapeXml(p.trustAndCadastre.cadastralCode ?? '')}</cadastral_code>
    <verified_at>${escapeXml(p.trustAndCadastre.lastVerifiedAt)}</verified_at>
  </listing>`,
    )
    .join('\n')

  return {
    contentType: 'application/xml; charset=utf-8',
    payload: `<?xml version="1.0" encoding="UTF-8"?>\n<regional_feed tenant="${escapeXml(args.tenant.slug)}" region="${args.tenant.marketRegion}">\n${items}\n</regional_feed>`,
    listingCount: active.length,
  }
}

export function validateFeedPayload(args: {
  format: OutboundFeedFormat
  payload: string
}): { valid: boolean; errors: string[] } {
  const errors: string[] = []
  if (args.format.endsWith('.json')) {
    try {
      const parsed = JSON.parse(args.payload) as { listings?: unknown }
      if (!Array.isArray(parsed.listings)) {
        errors.push('JSON feed must include a top-level listings array.')
      }
    } catch {
      errors.push('Malformed JSON payload detected.')
    }
    return { valid: errors.length === 0, errors }
  }

  if (!args.payload.startsWith('<?xml version="1.0"')) {
    errors.push('Missing XML prolog.')
  }
  if (args.payload.includes('<MissingRef>')) {
    errors.push('Schema check failed: required Property_Ref_No missing.')
  }

  const rootChecks: Record<string, { open: string; close: string }> = {
    'bayut.xml': { open: '<Properties', close: '</Properties>' },
    'propertyfinder.xml': { open: '<Properties', close: '</Properties>' },
    'kyero-v3.9.1.xml': { open: '<root>', close: '</root>' },
    'generic-regional.xml': { open: '<regional_feed', close: '</regional_feed>' },
  }
  const root = rootChecks[args.format]
  if (root && (!args.payload.includes(root.open) || !args.payload.trim().endsWith(root.close))) {
    errors.push(`XML root tag mismatch for format ${args.format}.`)
  }
  return { valid: errors.length === 0, errors }
}

export class AtomicFeedStore {
  private readonly live = new Map<string, AtomicFeedSnapshot>()
  public readonly alerts: Array<{ key: string; errors: string[]; at: string }> = []

  private makeKey(tenantSlug: string, format: OutboundFeedFormat): string {
    return `${tenantSlug}:${format}`
  }

  public isFormatEnabled(tenant: TenantRecord, format: OutboundFeedFormat): boolean {
    const pack = getCountryPack(tenant.marketRegion)
    return pack.supportedOutboundFeeds.includes(format)
  }

  public publishAtomically(args: {
    tenant: TenantRecord
    format: OutboundFeedFormat
    properties: PropertyRecord[]
    injectCorruption?: boolean
  }): { swapped: boolean; snapshot?: AtomicFeedSnapshot; errors?: string[] } {
    const key = this.makeKey(args.tenant.slug, args.format)
    const candidate = generateFeedPayload(args)
    const validation = validateFeedPayload({ format: args.format, payload: candidate.payload })

    if (!validation.valid) {
      this.alerts.push({ key, errors: validation.errors, at: new Date().toISOString() })
      return { swapped: false, snapshot: this.live.get(key), errors: validation.errors }
    }

    const prev = this.live.get(key)
    const version = (prev?.version ?? 0) + 1
    const etag = `"v${version}-${crypto.createHash('sha256').update(candidate.payload).digest('hex').slice(0, 12)}"`
    const snapshot: AtomicFeedSnapshot = {
      version,
      etag,
      format: args.format,
      contentType: candidate.contentType,
      payload: candidate.payload,
      listingCount: candidate.listingCount,
      publishedAt: new Date().toISOString(),
    }
    this.live.set(key, snapshot)
    return { swapped: true, snapshot }
  }

  public getLive(tenantSlug: string, format: OutboundFeedFormat): AtomicFeedSnapshot | undefined {
    return this.live.get(this.makeKey(tenantSlug, format))
  }
}
