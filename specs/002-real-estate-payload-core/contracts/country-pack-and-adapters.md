# Strategy Interfaces: Country Packs, Profile Engine, Feed & CRM Adapters

- **Feature**: `001-real-estate-payload-core`
- **Design Pattern**: Strict Strategy Pattern + Declarative Registry (zero cross-country `if/else` conditionals inside core Payload collections or shared React components)

---

## 1. `CountryPack` Interface (`packages/country-packs/src/types.ts`)

```ts
export type Wave1Region = 'UAE' | 'CY' | 'ES' | 'AM' | 'TR' | 'GE'
export type Wave2Region = 'TH' | 'ME' | 'RS' | 'UK' | 'US' | 'CA' | 'AU'
export type MarketRegion = Wave1Region | Wave2Region

export interface ComplianceIssue {
  field: string
  code: string
  message: string
  statuteRef: string
}

export interface ClosingCostLineItem {
  key: string
  labelKey: string
  amount: number
  currency: string
  rateDisplay?: string
  noteKey?: string
}

export interface ClosingCostBreakdown {
  propertyPrice: number
  currency: string
  items: ClosingCostLineItem[]
  totalEstimatedFees: number
  allInTotal: number
  commissionPayer: string
  safePaymentChecklistKeys: string[]
  disclaimerKey: string
}

export interface CountryPack {
  readonly region: MarketRegion
  readonly wave: 1 | 2
  readonly defaultCurrency: string
  readonly supportedCurrencies: readonly string[]
  readonly defaultLocales: readonly string[]
  readonly defaultAreaUnit: 'sqm' | 'sqft'
  readonly defaultRoomCountDisplayMode: 'bedrooms' | 'post_soviet_total_rooms'
  readonly defaultAutoExpireDays: { sale: number; rent: number }
  readonly supportedOutboundFeeds: readonly string[]
  readonly requiresConsentGateForAnalytics: boolean // GDPR / KVKK / CPRA

  /** Runs in properties.beforeChange when status transitions to 'active' or updates while 'active'. */
  validatePublish(args: {
    property: PropertyValidationInput
    tenant: TenantValidationInput
    agent?: AgentValidationInput | null
  }): ComplianceIssue[]

  /** Runs on every save (including drafts) to block structurally illegal values (e.g. ES tenant rental fee, nominee claims). */
  validateAlways(args: {
    property: PropertyValidationInput
    tenant: TenantValidationInput
  }): ComplianceIssue[]

  /** Builds 1-click official registry verification link if cadastralCode / permit exists. */
  buildRegistryVerifyUrl(args: {
    property: PropertyValidationInput
  }): { labelKey: string; url: string } | null

  /** Pure deterministic All-in Closing Cost calculator for PDP & unit golden tests. */
  calculateClosingCosts(args: {
    priceAmount: number
    currency: string
    transactionType: 'sale' | 'rent'
    options?: Record<string, string | number | boolean>
  }): ClosingCostBreakdown

  /** Returns required public legal footer & PDP disclosure blocks for the jurisdiction. */
  getPublicDisclosures(args: {
    property?: PropertyValidationInput
    tenant: TenantValidationInput
    agent?: AgentValidationInput | null
  }): Array<{ code: string; labelKey: string; value?: string; qrUrl?: string }>
}
```

### Wave 1 Country Pack Contract Matrix (All 6 Active in Stage 1 MVP)

| Pack | `validatePublish` Hard Blockers | `validateAlways` Blockers | `calculateClosingCosts` Formula | `supportedOutboundFeeds` |
| :--- | :--- | :--- | :--- | :--- |
| **`UAE`** | `uaeTrakheesiPermit`, `uaeMadmounQrUrl`, `tenant.ornNumber`, `agent.verifiedLicenseId` (BRN) | Missing `inboundEnquiryVerified` support flag | `4%` DLD + `AED 250` Title Deed + `AED 250` Map + `AED 4,000 + 5% VAT` Trustee (`>=500k`) or `AED 2,000 + 5% VAT` (`<500k`) + optional `0.25%` mortgage reg `+ AED 290` DLD admin fee | `bayut`, `propertyfinder` |
| **`CY`** | `tenant.compliancePackConfig.cyprusLicenseNo`, `titleDeedStatus`, `cyTitleDeedRef` (for `sale`) | Unlicensed brokerage claim | New build: `5%` reduced primary-residence VAT vs `19%` standard VAT; Resale: progressive Transfer Fee (`3%/5%/8%` with `50%` exemption toggle) + Stamp Duty | `kyero-v3.9.1` |
| **`ES`** | `esEnergyCertRating` (not empty); if STR: `esRegionalTouristCode` (`VUT`/`HUT`/`VFT`) | `transactionType === 'rent' && commissionPayer === 'tenant'` (`RDL 29/2026`); forbidden `NRUA` / Golden Visa strings | Resale: regional `ITP` (`6%–10%` by `esAutonomousCommunity`); New build: `10%` IVA + `1.2–1.5%` AJD + Notary/Registro (~`1%`) | `kyero-v3.9.1`, `idealista-json` |
| **`AM`** | `cadastralCode` recommended (warning if absent); `roomCountDisplayMode` enforced | None (clean B2B regional compliance) | State E-Cadastre registration fee + Notary deed fee + annual property tax estimate (`AMD` / `USD` dual display) | `generic-regional` |
| **`TR`** | `trTasinmazNo`, `trEidsVerified === true`, `tenant.compliancePackConfig.yetkiBelgesiNo`, `trTapuType` | Expired `trEidsExpiryDate < today`; numeric `commissionRatePercent > 4.0` on sales (`4%+20% KDV` sale / `1 mo+20% KDV` rent statutory cap) | `4%` Tapu Harcı + Döner Sermaye + SPK Appraisal + statutory commission cap disclosure + `Tapuda Güvenli Ödeme` notice + `trClosedDistrictForIkamet` flag | `generic-regional` |
| **`GE`** | `cadastralCode`, `frameCondition`, `ownershipQuotaType` | Foreign buyer land/house without `non_agricultural_verified` | `0%` property transfer tax + `150–200 GEL` NAPR registration + Notary/translation fees (`USD` / `GEL` dual display) | `generic-regional` |

---

## 2. `ProfilePolicy` Interface (`packages/profile-engine/src/types.ts`)

```ts
export type TenantProfile = 'urban_agency' | 'luxury' | 'solo_agent'

export interface ProfilePolicy {
  readonly profile: TenantProfile
  readonly maxHeroFilters: number // urban_agency: 4, luxury: 1 (omnibar), solo_agent: 0
  readonly allowVerticalFilterSidebar: false // ALWAYS false across all profiles
  readonly allowFilterModalOverlay: false    // ALWAYS false across all profiles
  readonly mapMode: 'split_view' | 'on_demand_toggle' | 'lazy_below_fold'
  readonly maxActiveAgents: number | null    // solo_agent: 1, others: null
  readonly allowedPageBlocks: readonly string[]
  readonly supportsCallForPrice: boolean     // luxury: true
  readonly supportsPrivateVault: boolean     // luxury: true
  readonly primaryCtaType: 'schedule_tour' | 'private_consultation' | 'direct_call_messenger'
  readonly requiredAnalyticsEvents: readonly string[]
}
```
- **Enforcement**:
  - `pages.beforeChange`: Rejects any block slug not present in `getProfilePolicy(tenant.profile).allowedPageBlocks`.
  - `agents.beforeChange`: Rejects activating `> 1` agent when `maxActiveAgents === 1` (`solo_agent`).
  - `DemoProfileSwitcher`: Rendered ONLY when `process.env.DEMO_MODE === 'true' && tenant.demoMode === true`. Swaps whole tenant context (`demo-urban-*` ↔ `demo-luxury-*`), never mixing profile policies.

---

## 3. Feed Ingestion & Atomic Outbound Interfaces (`packages/feed-adapters/src/types.ts`)

```ts
export interface IngestionAdapter {
  readonly source: 'bayut' | 'propertyfinder' | 'kyero' | 'idealista' | 'generic_regional' | 'reso' | 'reapit' | 'openimmo'
  fetchAndNormalize(args: {
    tenantId: string
    feedUrl: string
    credentials?: Record<string, string>
  }): Promise<NormalizedExternalListing[]>
}

export interface OutboundFeedGenerator {
  readonly format: 'bayut' | 'propertyfinder' | 'kyero-v3.9.1' | 'idealista-json' | 'generic-regional'
  readonly contentType: 'application/xml; charset=utf-8' | 'application/json; charset=utf-8'
  generate(args: { tenant: TenantFeedContext; properties: PropertyFeedItem[] }): Promise<string>
  validate(payload: string): Promise<{ valid: boolean; errors: string[] }>
}
```
- **Atomic Swap Rule**: `publishFeedAtomically()` runs `generate()` → `validate()` → writes candidate to `feeds/{tenantSlug}/{format}/versions/{timestamp}` on R2 → atomically updates `feeds/{tenantSlug}/{format}/current` pointer in R2 & Redis ONLY if `valid === true`.

---

## 4. CRM Outbox Adapter Interface (`packages/crm-adapters/src/types.ts`)

```ts
export interface CrmAdapter {
  readonly provider: 'bitrix24' | 'kommo' | 'fub' | 'webhook'
  pushLead(args: {
    lead: LeadOutboxPayload
    config: ResolvedServerCrmConfig // secrets resolved server-side only
  }): Promise<{ externalId: string; statusCode: number }>
}
```
- **Provider Requirements**:
  - `bitrix24`: `POST <webhook>/crm.lead.add.json` with UTM, property URL, and `consentArtifact` summary in `COMMENTS`.
  - `kommo`: `POST /api/v4/leads/complex` with Bearer token & custom fields mapping.
  - `follow-up-boss`: Strictly `POST https://api.followupboss.com/v1/events` with `X-System`, `X-System-Key`, Basic Auth API key, respecting `250 req / 10s` rate limit via queue concurrency.
  - `generic-webhook`: `POST` JSON signed with `X-RE-Signature: sha256=<hmac>`.
