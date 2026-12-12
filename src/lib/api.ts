import type {
  AgentRecord,
  ComplianceIssue,
  LeadRecord,
  LocalizedText,
  OutboundFeedFormat,
  PropertyRecord,
  TenantRecord,
} from '../core/types.js'
import type { ProfilePolicy } from '../core/profile-engine.js'

export interface TenantShowcase extends TenantRecord {
  countryName: LocalizedText
  supportedOutboundFeeds: OutboundFeedFormat[]
  requiresConsentGateForAnalytics: boolean
  profilePolicy: ProfilePolicy
  agents: AgentRecord[]
}

export interface CatalogPin {
  id: string
  slug: string
  lng: number
  lat: number
  priceAmount: number | null
  priceCurrency: string
  priceDisplayMode: 'exact' | 'from' | 'call_for_price'
  bedrooms: number
  totalRooms?: number
  interiorAreaSqm: number
  visibility: 'public' | 'private_client'
}

export interface CatalogSearchResponse {
  tenantSlug: string
  marketRegion: string
  canViewPrivateVault: boolean
  totalDocs: number
  pins: CatalogPin[]
  items: PropertyRecord[]
}

export interface PrivateClientProfile {
  id: string
  email: string
  fullName: string
  ndaApproved: boolean
  ndaSignedAt?: string
  smsOptOut: boolean
}

export interface OutboxStatusResponse {
  simulatedCrmOutage: boolean
  crmProvider: string
  totalLeads: number
  synced: number
  pendingOrFailed: number
  leads: LeadRecord[]
}

export async function fetchTenants(): Promise<{ demoMode: boolean; tenants: TenantShowcase[] }> {
  const res = await fetch('/api/tenants')
  if (!res.ok) throw new Error('Failed to load markets')
  return res.json()
}

export async function searchCatalog(params: {
  tenantSlug: string
  tx?: string
  propertyType?: string
  bedroomsMin?: number
  addressRegistrationSupported?: boolean
  officialContractAvailable?: boolean
  bbox?: string
  polygon?: Array<[number, number]>
  authToken?: string | null
}): Promise<CatalogSearchResponse> {
  const qs = new URLSearchParams({ tenantSlug: params.tenantSlug })
  if (params.tx && params.tx !== 'all') qs.set('tx', params.tx)
  if (params.propertyType && params.propertyType !== 'all') qs.set('propertyType', params.propertyType)
  if (params.bedroomsMin && params.bedroomsMin > 0) qs.set('bedroomsMin', String(params.bedroomsMin))
  if (params.addressRegistrationSupported) qs.set('addressRegistrationSupported', 'true')
  if (params.officialContractAvailable) qs.set('officialContractAvailable', 'true')
  if (params.bbox) qs.set('bbox', params.bbox)
  if (params.polygon && params.polygon.length >= 3) qs.set('polygon', JSON.stringify(params.polygon))

  const headers: Record<string, string> = {}
  if (params.authToken) {
    headers.Authorization = `Bearer ${params.authToken}`
  }
  const res = await fetch(`/api/catalog/search?${qs.toString()}`, { headers })
  if (!res.ok) throw new Error('Catalog search failed')
  return res.json()
}

export async function submitLead(payload: {
  tenantSlug: string
  type: 'tour_request' | 'private_consultation' | 'valuation' | 'callback'
  contactName: string
  email?: string
  phoneE164?: string
  preferredTime?: string
  message?: string
  propertyId?: string
  agentId?: string
  originPageUrl: string
  disclosureVersionId: string
  tcpaWrittenConsent: boolean
  gdprMarketingConsent: boolean
  turnstileToken: string
  honeypot?: string
}): Promise<{
  ok: boolean
  leadId?: string
  crmSyncStatus?: string
  crmExternalId?: string | null
  consentHash?: string
  inboundEnquiryVerified?: boolean
  error?: string
  message?: string
}> {
  const res = await fetch('/api/leads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return res.json()
}

export async function triggerMessengerClick(payload: {
  tenantSlug: string
  channel: 'telegram' | 'whatsapp' | 'viber'
  propertyId?: string
  originPageUrl: string
  utmSource?: string
}): Promise<{
  ok: boolean
  leadId?: string
  deepLink?: string
  crmSyncStatus?: string
  inboundEnquiryVerified?: boolean
}> {
  const res = await fetch('/api/leads/messenger-click', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return res.json()
}

export async function authenticatePrivateClient(payload: {
  tenantSlug: string
  email: string
  password: string
}): Promise<{
  ok?: boolean
  token?: string
  client?: PrivateClientProfile
  error?: string
}> {
  const res = await fetch('/api/private-clients/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return res.json()
}

export async function validatePropertyCompliance(payload: {
  tenantSlug: string
  property: PropertyRecord
  persist?: boolean
}): Promise<{
  ok: boolean
  issues?: ComplianceIssue[]
  property?: PropertyRecord
  error?: string
}> {
  const res = await fetch('/api/properties/validate-and-save', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return res.json()
}

export async function fetchFeedPreview(tenantSlug: string, format: OutboundFeedFormat): Promise<{
  ok: boolean
  contentType: string
  etag: string
  body: string
}> {
  const res = await fetch(`/api/feeds/${tenantSlug}/${format}`)
  const body = await res.text()
  return {
    ok: res.ok,
    contentType: res.headers.get('content-type') || 'text/plain',
    etag: res.headers.get('etag') || '',
    body,
  }
}

export async function republishFeed(
  tenantSlug: string,
  format: OutboundFeedFormat,
  injectCorruption: boolean,
): Promise<{
  swapped: boolean
  errors: string[]
  liveVersion: number | null
  liveEtag: string | null
  liveListingCount: number
}> {
  const res = await fetch(`/api/admin/feeds/${tenantSlug}/${format}/republish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ injectCorruption }),
  })
  return res.json()
}

export async function fetchOutboxStatus(tenantSlug: string): Promise<OutboxStatusResponse> {
  const res = await fetch(`/api/ops/outbox/${tenantSlug}`)
  if (!res.ok) throw new Error('Failed to load outbox')
  return res.json()
}

export async function toggleCrmOutage(enabled: boolean): Promise<{
  simulatedCrmOutage: boolean
  processed: number
  synced: number
  failed: number
}> {
  const res = await fetch('/api/ops/outbox/toggle-outage', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled }),
  })
  return res.json()
}

export async function executeGdprDsr(payload: {
  tenantSlug: string
  action: 'export' | 'erase'
  subjectEmail?: string
  subjectPhoneE164?: string
}): Promise<{
  ok: boolean
  action: 'export' | 'erase'
  matchedLeads: number
  leads: LeadRecord[]
}> {
  const res = await fetch('/api/admin/gdpr-dsr', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return res.json()
}

export async function fetchZeroLockinExport(tenantSlug: string): Promise<Record<string, unknown>> {
  const res = await fetch(`/api/admin/export-tenant/${tenantSlug}`)
  if (!res.ok) throw new Error('Export failed')
  return res.json()
}
