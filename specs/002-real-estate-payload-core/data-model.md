# Data Model Specification: `real-estate-payload-core`

- **Database**: `PostgreSQL 16+` + `PostGIS` (`ghcr.io/payloadcms/postgis-vector:latest`)
- **Adapter**: `@payloadcms/db-postgres` (`idType: 'uuid'`, `extensions: ['postgis']`, `blocksAsJSON: true`, `push: false`)
- **Multi-Tenancy**: `@payloadcms/plugin-multi-tenant` (`useBaseFilter: true`, `useTenantAccess: true`)
- **Locales**: `en` (fallback), `ru`, `ar`, `el`, `es`, `hy`, `tr`, `ka` (field-level `_locales` tables with graceful fallback to tenant primary locale)

---

## 1. Entity Relationship Overview

```text
tenants (1) ──┬──< properties (N) ──> locations (N:1, nested hierarchy)
              │         ├──> developments (N:1, optional off-plan project)
              │         ├──> agents (N:1, primary listing broker)
              │         └──> media (N:M gallery + floorPlans + PDFs)
              ├──< locations (N, self-referencing parent via nested-docs)
              ├──< developments (N)
              ├──< agents (N; max 1 active when tenant.profile === 'solo_agent')
              ├──< leads (N, append-only) ──> properties (optional), agents (optional)
              ├──< testimonials (N)
              ├──< pages (N, profile-filtered Lexical + blocksAsJSON)
              ├──< media (N, Cloudflare R2 S3 adapter)
              ├──< private-clients (N, auth-enabled NDA VOW users)
              └──< viewing-logs (N, Phase 1.1 append-only OTP viewing protocol)
```

---

## 2. Collection Schemas & SQL Invariants

### 2.1 `tenants`
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `id` | `uuid` | PK |
| `slug` | `text` | Unique, URL-safe, indexed |
| `name` | `text` | Required, Agency / Brand display name |
| `domains` | `array<text>` | Unique domain entries (`dubai-agency.com`), indexed for middleware lookup |
| `profile` | `select` | Required: `'urban_agency' \| 'luxury' \| 'solo_agent'` |
| `demoMode` | `checkbox` | Default `false`; only `true` allows Demo Profile Switcher |
| `marketRegion` | `select` | Required: Wave 1 `'UAE' \| 'CY' \| 'ES' \| 'AM' \| 'TR' \| 'GE'`; Wave 2 `'TH' \| 'ME' \| 'RS' \| 'UK' \| 'US' \| 'CA' \| 'AU'` |
| `defaultLocale` | `select` | Default `'en'` |
| `enabledLocales` | `select[]` | Subset of supported locales |
| `defaultCurrency` | `text` | ISO 4217 (`AED`, `EUR`, `USD`, `AMD`, `TRY`, `GEL`, `GBP`) |
| `enabledCurrencies` | `array<text>` | Allowed display currencies |
| `areaUnit` | `select` | `'sqm' \| 'sqft'` (storage is always canonical `m²`) |
| `roomCountDisplayMode` | `select` | `'bedrooms' \| 'post_soviet_total_rooms'` (default `'post_soviet_total_rooms'` for `AM`/`GE`/`RS`) |
| `featureFlags` | `json` | `{ enablePrivateVault, enableTelegramBot, enableClosingCostCalc, enableMapDraw, ... }` |
| `brandTokens` | `group` | `primaryHex`, `accentHex`, `surfaceHex`, `fontDisplay`, `fontBody`, `logoMediaRef` (min width `112px`) |
| `legalConfig` | `group` | `entityName`, `entityRegNumber`, `ornNumber` (UAE), `mlsDisclaimer`, `complianceToolDisclaimerText`, `gbpCanonicalAddress`, `gbpPhoneE164`, `autoExpireDays` (`json`: `{ sale?: number, rent?: number }`, fallback when property override absent) |
| `compliancePackConfig` | `json` | Region-specific agency credentials: `{ cyprusLicenseNo, yetkiBelgesiNo, armeniaCertNo, registarPosrednikaNo, amiLicenseNo, esAutonomousCommunity }` |
| `messengersConfig` | `group` | `whatsappE164`, `telegramBotUsername`, `telegramChannelUrl`, `viberE164` |
| `crmConfig` | `group` | Server-only (`access.read: superAdminOnly`): `provider` (`'bitrix24' \| 'kommo' \| 'fub' \| 'webhook' \| 'none'`), `endpointUrl`, `encryptedSecretRef` (env key or KMS cipher, never returned to client) |

### 2.2 `properties` (Canonical RESO DD 2.0 + Delta v2.0)
- **Versioning**: `versions: { drafts: true }` (requires `payload >= 3.95.0` PR `#19332` for `point` column).
- **Top-Level Filter Columns** (NEVER stored solely inside JSONB blocks):
  - `tenant` (`uuid`, FK → `tenants.id`, NOT NULL)
  - `externalSource` (`select`: `'manual' \| 'bayut' \| 'propertyfinder' \| 'kyero' \| 'idealista' \| 'generic_regional' \| 'reso' \| 'reapit' \| 'openimmo'`, default `'manual'`)
  - `externalId` (`text`, nullable for manual; composite `customerId:entityType:id` for Reapit)
  - `listingKey` (`text`, unique per tenant, human-readable ref e.g. `DXB-2026-0412`)
  - `slug` (`text`, localized, indexed per tenant)
  - `title` (`text`, localized, required)
  - `description` (`richText` Lexical, localized)
  - `status` (`select`: `'active' \| 'pending' \| 'sold' \| 'rented' \| 'off_market' \| 'expired'`, default `'off_market'`, indexed)
  - `visibility` (`select`: `'public' \| 'private_client'`, default `'public'`, indexed)
  - `transactionType` (`select`: `'sale' \| 'rent'`, required, indexed)
  - `propertyType` (`select`: `'apartment' \| 'villa' \| 'townhouse' \| 'penthouse' \| 'commercial' \| 'land' \| 'new_build'`, indexed)
  - `priceAmount` (`number`, numeric(14,2), indexed; nullable only if `priceDisplayMode === 'call_for_price'`)
  - `priceCurrency` (`text`, ISO 4217, required)
  - `priceDisplayMode` (`select`: `'exact' \| 'from' \| 'call_for_price'`, default `'exact'`)
  - `bedrooms` (`integer`, indexed)
  - `totalRooms` (`integer`, nullable, used in `post_soviet_total_rooms` mode)
  - `bathroomsFull` (`integer`)
  - `bathroomsPartial` (`integer`)
  - `interiorAreaSqm` (`number`, canonical `m²`, indexed)
  - `lotAreaSqm` (`number`, canonical `m²`, nullable)
  - `location` (`point`, SRID 4326 `[lng, lat]`, PostGIS `GiST` indexed)
  - `address` (`group`: `countryCode`, `city`, `district`, `street`, `postalCode`, `hideStreetAddress` boolean)
  - `mediaGallery` (`array<{ media: relation(media), caption?: localized text }>`)
  - `floorPlans` (`array<{ media: relation(media), label: localized text, areaSqm?: number }>`)
  - `videoUrl` (`text`, validated YouTube/Vimeo URL; rendered via click-facade)
  - `matterportId` (`text`, rendered via click-facade `play=0&wh=0`)
  - `lifestyleTags` (`select[]`: `'waterfront' \| 'golf' \| 'sea_view' \| 'historic' \| 'new_development' \| 'ski' \| 'investment'`)
  - `agentRef` (`relation(agents)`, required for `active`)
  - `neighborhoodRef` (`relation(locations)`, required for `active`)
  - `developmentRef` (`relation(developments)`, optional)
- **Group `trustAndCadastre`** (top-level SQL columns via flattened group):
  - `cadastralCode` (`text`), `registryVerifyUrl` (`text`, validated HTTPS URL)
  - `titleDeedStatus` (`select`: `'issued_clean' \| 'off_plan_escrow' \| 'mortgage_release_required' \| 'leasehold_registered' \| 'separate_title_pending'`, indexed)
  - `ownershipQuotaType` (`select`: `'freehold_foreign' \| 'freehold_local_only' \| 'leasehold_30yr' \| 'non_agricultural_verified'`, indexed)
  - `lastVerifiedAt` (`date`, indexed — used by daily `listing-expiry` job)
  - `autoExpireDays` (`integer`, nullable override; effective window resolves strictly as `property.autoExpireDays ?? tenant.legalConfig.autoExpireDays[tx] ?? countryPack.defaultAutoExpireDays[tx]`)
- **Group `complianceMeta`**:
  - UAE: `uaeTrakheesiPermit` (`text`), `uaeMadmounQrUrl` (`text`)
  - Cyprus: `cyTitleDeedRef` (`text`), `cyVatRegime` (`'vat_5_eligible' \| 'vat_19_standard' \| 'resale_transfer_fee'`)
  - Spain: `esRegionalTouristCode` (`text`, VUT/HUT/VFT), `esEnergyCertRating` (`'A'..'G' \| 'pending'`), `esAutonomousCommunity` (`text`)
  - Turkey: `trTasinmazNo` (`text`), `trEidsVerified` (`boolean`), `trEidsExpiryDate` (`date`), `trTapuType` (`'kat_mulkiyeti' \| 'kat_irtifaki' \| 'arsa_tapusu'`), `trIskanStatus` (`'issued' \| 'pending'`), `trClosedDistrictForIkamet` (`boolean`)
  - Wave 2 reserved columns (nullable, populated only when Wave 2 packs activate): `meBrokerageContractSigned`, `meLegalizationStatus`, `thForeignQuotaRemaining`, `mlsAttributionName`, `mlsAttributionContact`, `mlsDisclaimerDate`, `sellerOffMarketDisclosureSigned`, `ukTenure`, `ukLeaseYears`, `ukServiceCharge`, `ukGroundRent`, `ukCouncilTaxBand`, `ukEpcRating`, `ukMaterialInfoVerified`.
- **Group `commissionAndRelocation`**:
  - `commissionPayer` (`select`: `'seller' \| 'buyer' \| 'split_50_50' \| 'landlord' \| 'tenant' \| 'developer_0_buyer'`, required for `active`)
  - `commissionRatePercent` (`number`, `numeric(5,2)`, nullable — validated numerically against statutory caps such as Turkey `<= 4.0%` sale cap)
  - `commissionRateText` (`text`, localized)
  - `vatIncluded` (`boolean`)
  - `officialContractAvailable` (`boolean`, indexed)
  - `addressRegistrationSupported` (`boolean`, indexed — `beli karton`/`empadronamiento`/`ikamet`)
  - `heatingType` (`select`: `'central' \| 'individual_gas' \| 'electric' \| 'heat_pump' \| 'underfloor' \| 'ac_only' \| 'none'`)
  - `frameCondition` (`select`: `'black_frame' \| 'white_frame' \| 'green_frame' \| 'turnkey' \| 'renovated'`)
  - `residencyNote` (`group`: `eligibleFlag`, `minThresholdAmount`, `lastCheckedDate`, `mandatoryDisclaimer`)

#### Required SQL Indexes (`src/lib/db-indexes.ts` via `afterSchemaInit` / `extendTable`)
```sql
-- Composite catalog search index (NFR-004: p95 <= 80ms @ 100k rows)
CREATE INDEX idx_properties_catalog_core
  ON properties (tenant_id, status, visibility, transaction_type, price_amount, bedrooms);

-- Relocator trust filter index
CREATE INDEX idx_properties_relocator_trust
  ON properties (tenant_id, status, visibility, title_deed_status, address_registration_supported);

-- Idempotent feed ingestion upsert key
CREATE UNIQUE INDEX uidx_properties_external_upsert
  ON properties (tenant_id, external_source, external_id)
  WHERE external_id IS NOT NULL;

-- Spatial PostGIS GiST index (SRID 4326)
CREATE INDEX idx_properties_location_gist
  ON properties USING GIST (location);

-- Freshness auto-expiry job scan index
CREATE INDEX idx_properties_expiry_scan
  ON properties (status, last_verified_at)
  WHERE status = 'active';
```

### 2.3 `locations`
- `@payloadcms/plugin-nested-docs` (`parent`, `breadcrumbs[]`).
- Fields: `tenant`, `slug` (localized), `name` (localized), `level` (`'country' \| 'city' \| 'neighborhood'`), `boundaryPolygon` (`json` GeoJSON Polygon stored/indexed for PostGIS `ST_Within`), `guideContent` (`richText` Lexical, localized), `marketStats` (`group`: `medianPriceSqm`, `avgDaysOnMarket`, `updatedAt`), `seo` (`@payloadcms/plugin-seo`).
- Index: unique `(tenant_id, parent_id, slug)`.

### 2.4 `developments`
- Fields: `tenant`, `slug` (localized), `name` (localized), `developerName`, `handoverQuarter` (`text`, e.g. `2027-Q4`), `paymentPlanSchedule` (`array<{ milestone, percent }>`), `escrowAccountRef` (UAE DLD / TR Güvenli Ödeme), `location` (`point`), `neighborhoodRef`, `mediaGallery[]`, `seo`.

### 2.5 `agents`
- Fields: `tenant`, `slug`, `fullName`, `portrait` (`relation(media)`, required), `rank` (`'leadership' \| 'associate' \| 'solo'`), `verifiedLicenseId` (BRN / Cyprus License / Yetki Belgesi / Cert), `dldRegisteredPhone` (UAE), `phoneE164`, `whatsappE164`, `telegramHandle`, `viberPhone`, `spokenLanguages[]`, `bio` (localized Lexical), `specializationDistricts` (`relation(locations)[]`), `dealStats` (`group`: `closedDealsCount`, `volumeLabel`), `sameAs[]` (`array<url>` for Schema `Person`), `isActive` (`boolean`).
- **Validation Hook**: When `tenant.profile === 'solo_agent'`, reject creating/activating a 2nd active agent (`FR-002`).

### 2.6 `leads` (Append-Only Audit & CRM Outbox Source)
- Fields:
  - `tenant`, `type` (`'tour_request' \| 'private_consultation' \| 'valuation' \| 'callback' \| 'whatsapp_click' \| 'telegram_click' \| 'viber_click' \| 'viewing_protocol_request'`)
  - `contactName`, `email`, `phoneE164`, `preferredTime`, `message`
  - `propertyRef` (optional), `agentRef` (optional), `utmParams` (`json`)
  - `consentArtifact` (`group`, **immutable after create**):
    - `ip` (`text`), `userAgent` (`text`), `timestamp` (`date`, server UTC)
    - `exactDisclosureTextHash` (`text`, SHA-256 hex)
    - `tcpaWrittenConsent` (`boolean`), `gdprMarketingConsent` (`boolean`)
    - `inboundEnquiryVerified` (`boolean` — mandatory `true` for UAE Circular 02-2026 audit)
    - `originPageUrl` (`text`)
  - `crmSyncStatus` (`select`: `'pending' \| 'synced' \| 'failed' \| 'skipped'`, default `'pending'`, indexed)
  - `crmExternalId` (`text`), `crmLastError` (`text`), `crmAttemptCount` (`integer`, default `0`)
  - `anonymizedAt` (`date`, nullable — set on GDPR/KVKK erasure while preserving `consentArtifact` legal hashes)
- **Access Control**: `create` allowed via trusted Server Action / Local API only; `update` restricted to system job worker updating `crmSyncStatus`/`crmExternalId`/`crmLastError`/`crmAttemptCount` or DSR anonymizer (`consentArtifact` mutation hard-blocked in `beforeChange`); `delete` denied for non-super-admin.

### 2.7 `testimonials`, `pages`, `media`, `private-clients`
- **`testimonials`**: `tenant`, `quote` (localized), `clientLabel`, `externalVerificationUrl` (Google/Trustpilot/Zillow), `dealVolumeLabel`, `neighborhoodRef`. Never emits self-hosted `AggregateRating`.
- **`pages`**: `tenant`, `slug` (localized), `title` (localized), `layout` (`blocks`, `blocksAsJSON: true`, validated by `ProfilePolicy.allowedBlocks` in `beforeChange`), `seo`. `afterChange` triggers Redis `revalidatePath` (old & new slug) + `revalidateTag('pages:${tenantId}')`.
- **`media`**: `tenant`, `alt` (localized, **REQUIRED** for WCAG 2.1 AA), `focalX`/`focalY`, `pdfTextLayerVerified` (boolean for accessible brochures). `@payloadcms/storage-s3` (Cloudflare R2) with `sharp` sizes: `card` (`640w`), `heroMobile` (`828w`), `heroDesktop` (`1920w`), `og` (`1200x630`) in AVIF/WebP.
- **`private-clients`**: Auth-enabled collection (`auth: true`), `tenant`, `email`, `fullName`, `phoneE164`, `ndaApproved` (`boolean`, default `false`, admin-only editable), `ndaSignedAt` (`date`), `ndaDocumentHash` (`text`), `savedSearches` (`json`), `favorites` (`relation(properties)[]`), `smsOptOut` (`boolean` for TCPA `STOP` suppression).

### 2.8 `viewing-logs` *(Phase 1.1 — Schema Stubbed, Deferred Post-2 Pilots)*
- Append-only viewing record: `tenant`, `propertyRef`, `agentRef`, `clientName`, `clientPhoneHash`, `otpVerifiedAt`, `commissionTermsHash`, `signedPdfMediaRef`.

---

## 3. Server-Side Access Control Matrix

| Collection | Public Read | Authenticated `private-clients` | Tenant Admin / Editor | Super Admin |
| :--- | :--- | :--- | :--- | :--- |
| `properties` | `tenant = reqTenant AND status IN ('active','pending','sold','rented') AND visibility = 'public'` | Public predicate **OR** (`visibility = 'private_client' AND user.ndaApproved === true AND tenant = user.tenant`) | Scoped to `user.tenants` | Full |
| `leads` | Deny | Deny | Read own tenant only (no `consentArtifact` edit/delete) | Full + DSR |
| `private-clients` | Deny | Read/update own profile (cannot self-set `ndaApproved`) | Scoped to `user.tenants` | Full |
| `tenants` | Public safe projection (`crmConfig` stripped) | Public safe projection | Own tenant (read/edit brand/legal; `crmConfig` secret write-only) | Full |
| `agents` / `locations` / `developments` / `pages` / `media` / `testimonials` | Scoped to `reqTenant` | Scoped to `reqTenant` | Scoped to `user.tenants` | Full |

---

## 4. Zero-Downtime Schema Evolution (4-Phase Expand/Contract & Rollback Policy)

Because Tier B/C HA clusters run `2+` rolling Next.js replicas against a shared PostgreSQL/PostGIS database, all schema changes after initial release MUST obey the 4-phase Expand/Contract lifecycle:
1. **Expand**: Ship additive, nullable (or defaulted) Drizzle SQL migrations only (`ADD COLUMN ... NULL`, `CREATE INDEX CONCURRENTLY`). Single-step column renames, column/table drops, or `ADD COLUMN ... NOT NULL` without a default are **forbidden**.
2. **Dual-Write**: Deploy application code writing both old and new columns while tolerating nulls on read.
3. **Backfill & Read-Switch**: Run idempotent background backfill job via `payload-jobs`, verify row parity, then switch reads to the new column.
4. **Contract**: Only after all active HA replicas stop referencing the legacy column, ship a dedicated cleanup migration dropping the obsolete element.
- **Down-Migration Rollback Verification**: Every checked-in migration in `apps/web/src/migrations/` MUST implement a deterministic `down()` handler tested in CI (`migrate` → `migrate:down` → `migrate`) while asserting PostGIS `spatial_ref_sys` row count remains intact (`push: false`).
