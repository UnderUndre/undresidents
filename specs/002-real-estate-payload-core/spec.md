# Feature Specification: `real-estate-payload-core` (v2.0 — Modular Multi-Tenant Real Estate Platform & B2B Boilerplate)

- **Feature Branch / Slug**: `002-real-estate-payload-core`
- **Status**: Clarified v2.1 (All SpecKit Phase 2 Clarifications Resolved — Ready for `/speckit.full-plan`)
- **Target Core Stack**: `Payload CMS >= 3.95.0` (MIT, pinned minor/patch across all `@payloadcms/*`), `Next.js 16.x` (App Router, RSC, `output: 'standalone'`), `React 19.3.x`, `TypeScript 5.9+`, `Node.js 24 LTS (>=24.22.3)`, `pnpm 10.x`, `PostgreSQL 16+` + `PostGIS`, `Cloudflare R2`, `MapLibre GL JS` + `Protomaps PMTiles`, `Redis` (`@neshca/cache-handler`)
- **Business Plan Reference**: `specs/002-real-estate-payload-core/business-plan.md`

---

## 1. Executive Summary & Scope Boundaries

### 1.1 Product Purpose

`real-estate-payload-core` is a modular, high-performance, compliance-enforced B2B real estate web engine built on `Payload CMS v3.95+` and `Next.js 16`. It enables licensed real estate brokerages and web studios to replace vulnerable, slow WordPress/Elementor sites (`36.3%` mobile CWV pass rate, `11,334` WP vulnerabilities in 2025) and lock-in SaaS platforms (`$4,319–$18,000+/yr`, zero code ownership) with a fast, sovereign, zero-lock-in web platform engineered around **Compliance-as-a-Moat**, **Hyperlocal SEO**, **Telegram/WhatsApp/CRM Zero-Lead-Drop Capture**, and **Self-Hosted Vector Mapping (`MapLibre + PMTiles`)**.

The single codebase serves two commercial distribution modes (per `business-plan.md`):
1. **Contour A — Managed Multi-Tenant Cluster**: Shared HA multi-tenant deployment (`$2,500` setup + `$299/mo` or `$5,490/yr` SWIFT) targeting licensed sales agencies (`3–50` agents, commission `>= $6,400/deal`), launching with **6 Wave 1 Country Packs** (**Dubai UAE**, **Cyprus**, **Coastal Spain**, **Turkey**, **Armenia**, **Georgia**) engineered via a declarative Strategy Pattern registry, followed by Wave 2 (**Phuket/Thailand**, **Montenegro**, **Serbia**, **UK/US/CA**).
2. **Contour B — B2B Developer Boilerplate**: Self-hostable full-source license (`$499 / $799 / $1,499` via Paddle/Polar) for web studios and developers worldwide—immediately unlocking local studio demand in **Armenia, Georgia, Turkey, Cyprus, Spain, and UAE** via the same 6 Wave 1 packs, plus Tier 2/3 markets where `$299/mo` SaaS is non-viable.

### 1.2 Explicit Non-Goals & Anti-Patterns (Hard Exclusions)

The following items are **explicitly prohibited** from architecture and MVP scope based on verified legal, economic, and security evidence:

| Excluded Item | Rationale |
| :--- | :--- |
| **Two-sided public portal / classifieds aggregator** | Network effects & multi-homing lock markets behind incumbents (`Sahibinden` Rekabet Kurulu, `Zillow v. REX`, `Purplebricks` collapse). Product is strictly B2B infrastructure for agency-owned domains. |
| **Unofficial scrapers / auto-posters for closed portals** (`List.am`, `Myhome.ge`, `SS.ge`, `4zida.rs`) | No public APIs exist; scrapers break constantly, risk bans, and cause illegal unauthorized listings under TR `EİDS`, ME `89/2025`, and UAE `Trakheesi`. Replace with clean outbound XML feeds. |
| **Retail `$89` DIY template for non-technical solo agents** | Median solo agent cannot run Docker, PostGIS migrations, or weekly Payload CVE patches. Only sold via Managed Cluster or B2B Studio Boilerplate. |
| **`@payloadcms/plugin-form-builder` in lead capture** | Eliminated due to RCE attack surface (`CVE-2026-105857`) and strict TCPA/DLD consent typing requirements. Replaced by append-only `leads` collection + Next.js Server Action + Zod + Cloudflare Turnstile. |
| **AI chatbots & unapproved AI listing copywriters in MVP** | Direct US Fair Housing Act (`42 U.S.C. § 3604`) and UK DMCC liability risk. Cut from MVP; any future AI text requires mandatory human approval gate. |
| **JS accessibility overlay widgets** (e.g., `accessiBe`) | FTC `$1M` enforcement order (May 2025); `1,416` ADA lawsuits targeted sites using overlays in 2025. Native WCAG 2.1 AA semantics only. |
| **Crime-rate map layers & demographic filters** | Direct Fair Housing Act (`42 U.S.C. § 3604`) violation. Structurally banned in schema and UI. |
| **Promotion of nominee land/villa schemes (Thailand/Bali) or "guaranteed residency/Golden Visa" claims** | Criminal/deportation risk (`Thailand FBA Sec. 36` / `DBD Order 2/2569`, `Indonesia Law 6/2011`), abolished Golden Visas (`ES Organic Law 1/2025`, `PT Lei 56/2023`), raised thresholds (`GE >$150k`, `ME €150k`). |
| **Full in-CMS CRM, native mobile apps, Elementor-style freeform visual builder, or Payload 4.0 beta** | Breaks 6-week MVP limit and production stability. Pin `Payload 3.95.0+` with forward-compatible conventions (Lexical only, plain CSS without `.scss`, isolated `next/navigation` usage). |
| **Self-authored `AggregateRating` Schema stars & `FAQPage` rich-snippet abuse** | Ineligible per Google Search Central; `RealEstateListing` is implemented strictly for entity semantics and AI search citation (`GPTBot`, `PerplexityBot`, `ClaudeBot`). |

---

## 2. Target Personas & Prioritized User Stories

### Story P1-1: Licensed Brokerage Director Launching a Compliant Site (Wave 1 — UAE / Cyprus)
**As** a director of a licensed real estate agency (`5–40` brokers),
**I want** to deploy a fast, branded website locked to our positioning profile (`urban_agency`, `luxury`, or `solo_agent`) with automatic compliance blocking and zero-loss CRM lead routing,
**so that** we generate direct SEO leads without paying portal markups, avoid regulatory fines (`AED 50,000` DLD / criminal unlicensed claims in Cyprus), and retain 100% ownership of our domain, code, and database.

**Acceptance Scenarios**:
1. **Given** a tenant configured with `marketRegion = 'UAE'` and `profile = 'urban_agency'`, **When** an editor tries to change a property's `status` to `'active'` without `uaeTrakheesiPermit` and `uaeMadmounQrUrl`, **Then** Payload's `beforeChange` hook rejects the save with a structured validation error citing missing DLD permit fields.
2. **Given** a visitor submits a tour request or clicks the corporate Telegram bot CTA on a Dubai listing, **When** the action is processed, **Then** a lead record is transactionally written to PostgreSQL with an immutable `consentArtifact` (`inboundEnquiryVerified: true`, `originPageUrl`, `timestamp`, `ip`, `userAgent`, `exactDisclosureTextHash`) AND queued into `payload-jobs` (`crm-outbox`) for delivery to `Bitrix24` / `Kommo` / `Follow Up Boss`.
3. **Given** the agency's external CRM (`Kommo`/`Bitrix24`/`FUB`) is offline for 6 hours, **When** visitors submit 25 inquiries, **Then** 0 leads are lost; all 25 remain persisted in `leads` with `crmSyncStatus: 'pending'`/`'failed'` and automatically sync via exponential backoff once the CRM recovers.

### Story P1-2: Cross-Border Buyer / Relocator Searching & Verifying Listings
**As** a cross-border buyer or relocator browsing on a mobile device (`4G`),
**I want** to browse listings in my language (`RU` / `EN` / local), filter by verified legal attributes (clean title, foreign freehold quota, address registration support, commission payer), inspect the map and floor plans without lag, and see the true All-in Closing Cost before contacting an advisor,
**so that** I avoid fake bait-and-switch listings, hidden fees, blocked title deeds, and unbankable deals.

**Acceptance Scenarios**:
1. **Given** a user visits the catalog on a throttled 4G mobile connection, **When** the page loads, **Then** the hero image loads eagerly with `fetchpriority="high"` (`LCP <= 2.2s`), initial client JS stays `< 180 KB gzip`, `CLS <= 0.05`, and `INP <= 150ms`.
2. **Given** a buyer opens a property detail page (PDP) in `CY`, `ES`, `UAE`, `ME`, `RS`, `GE`, or `TR`, **When** viewing the pricing panel, **Then** they see the listing price (or `Call for Price` in `luxury`), explicit `commissionPayer`, verified `titleDeedStatus` / `ownershipQuotaType`, a 1-click `registryVerifyUrl` link to the official state registry (`NAPR` / `RGZ` / `TKGM` / `DLD`), `lastVerifiedAt` freshness timestamp, and the configured **All-in Closing Cost** breakdown + safe payment rails disclaimer.
3. **Given** a tenant has `roomCountDisplayMode = 'post_soviet_total_rooms'` (e.g., `AM`, `GE`, `RS`), **When** viewing listings, **Then** room counts display clearly with explicit total-rooms vs bedrooms clarification so relocators are never misled.
4. **Given** a listing in `urban_agency` mode is viewed in Split View, **When** the user pans the MapLibre vector map or draws a custom polygon (`Draw on Map`), **Then** PostGIS (`ST_Within` / bbox GiST) returns matching properties in `p95 <= 80ms` without vertical filter sidebars or modal map overlays.

### Story P1-3: Agency Compliance Officer & Listing Manager Maintaining Fresh Inventory
**As** an agency listing manager or compliance officer,
**I want** automated freshness expiry, strict jurisdiction-specific pre-publish checks, and clean XML feed sync without manual re-entry across portals,
**so that** stale or non-compliant listings never appear live and never wipe out portal feeds due to syntax errors.

**Acceptance Scenarios**:
1. **Given** a listing's `lastVerifiedAt` is older than `autoExpireDays` (default `45` days; `30` days for UAE rentals), **When** the scheduled Payload Job runs, **Then** the listing is automatically transitioned out of public `active` status (or flagged/unpublished per tenant policy) and revalidated across all cluster replicas via Redis.
2. **Given** a tenant with `marketRegion = 'ES'` attempts to save a rental listing (`transactionType = 'rent'`) with `commissionPayer = 'tenant'`, **When** saving, **Then** `beforeChange` blocks the mutation citing Spanish `RDL 29/2026` / `Ley 12/2023`.
3. **Given** an outbound Bayut/Property Finder XML feed is regenerated, **When** XML schema validation fails on any listing, **Then** the previous valid XML artifact remains live (atomic swap) and an alert is logged so the portal's live inventory is never wiped.

### Story P2-1: Luxury Private-Client Buyer Accessing Off-Market / VOW Catalog
**As** an HNW/UHNW buyer invited to a `luxury` agency's private office,
**I want** to log in after signing an NDA and inspect `visibility: 'private_client'` off-market residences, switch currencies (`USD`/`EUR`/`GBP`/`AED`) and units (`sq ft`/`m²`), and book a private advisor consultation,
**so that** confidential listings remain protected from unauthorized public exposure (including Zillow Listing Access Standards penalties in the US).

**Acceptance Scenarios**:
1. **Given** an unauthenticated visitor or an authenticated user with `ndaApproved !== true`, **When** querying the REST/GraphQL/RSC endpoints for `properties`, **Then** Payload server-side Access Control returns `0` records where `visibility === 'private_client'`.
2. **Given** an authenticated `private-clients` user with `ndaApproved === true`, **When** visiting the Private Exclusives collection, **Then** they can view off-market properties, save collections, and request an accessible HTML/PDF dossier.

### Story P2-2: Web Studio Developer Deploying Contour B Boilerplate
**As** a technical lead at a web studio in the EU, UK, UAE, US, Armenia, Georgia, or Serbia,
**I want** a clean, self-hostable `real-estate-payload-core` repository with Docker Compose, Coolify/Terraform manifests, Drizzle migration entrypoint, and pluggable feed/CRM adapters,
**so that** I can deploy a production-hardened client site in days rather than 3 months, with zero vendor lock-in.

**Acceptance Scenarios**:
1. **Given** a studio clones the Contour B release and configures `.env`, **When** starting the production container, **Then** Drizzle migrations run cleanly on container startup (never during `pnpm build`), `push: false` protects PostGIS `spatial_ref_sys`, and `pnpm audit` reports `0` critical/high CVEs.
2. **Given** a studio switches `tenant.profile` between `urban_agency`, `luxury`, and `solo_agent`, **When** rendering the site, **Then** the Hero, filter bar, catalog layout, PDP layout, and allowed Page Builder blocks update deterministically without mixing conflicting patterns.

### Story P3-1: Agency Protecting Commission via Digital Viewing Protocol (`Phase 1.1` — Post-2 Pilots)
**As** an agency operating in Montenegro (`Law 89/2025`, 9-month commission protection), Serbia (`Law 95/13`), or Turkey,
**I want** an append-only digital viewing log (`viewing-logs`) with client OTP confirmation and signed PDF hash,
**so that** we hold verifiable proof of property introduction if a client attempts to bypass the agency.

---

## 3. Strict Positioning Profiles Contract (`tenant.profile`)

The `tenant.profile` field strictly governs the frontend RSC layout, allowed Page Builder blocks, above-the-fold Hero, filter surface, PDP structure, and conversion CTA. **Config/schema validation MUST reject forbidden combinations** (e.g., placing 15 search filters on a `luxury` Hero, putting an agency-wide search bar instead of the expert portrait on a `solo_agent` Hero, or placing Split View filters in a vertical sidebar / modal overlay).

- **Production Single-Profile Invariant**: Every production tenant (`demoMode: false`) MUST remain locked to exactly one profile (`urban_agency`, `luxury`, or `solo_agent`) to preserve positioning discipline.
- **Demo Showcase Profile Switcher**: When `demoMode: true` (outreach & sales showcase environments), the platform MUST render an unobtrusive Demo Switcher bar allowing prospects to toggle seamlessly between seeded **`urban_agency`** and **`luxury`** demo tenants (switching the full layout, design tokens, Hero, catalog, and PDP template deterministically without ever mixing components from different profiles inside a single view).

| Specification Dimension | Profile 1: `urban_agency` (Mass Market) | Profile 2: `luxury` (Premium / UHNW) | Profile 3: `solo_agent` (Niche Expert) |
| :--- | :--- | :--- | :--- |
| **Above the Fold (Hero)** | Search bar with transaction tabs (`Buy` / `Rent` / `Sell`), location autocomplete, and max `4` core filters (price, bedrooms, type, area) over static `<img>` (`fetchpriority="high"`). | Full-bleed flagship property photo (`1920px` AVIF/WebP, eager load, zero mobile carousel/autoplay video, contrast scrim `>= 4.5:1`), concise headline + max `3` volume metrics; filters collapsed to a single omnibar or `Explore Collection` trigger. | High-resolution expert portrait (or signature niche architecture) + strict district/asset specialization headline + `2–3` verified transaction metrics + direct contact bar. |
| **Primary CTA** | Property search & tour booking: `Search Homes` on Hero; sticky `Schedule a Tour` form (date, time, in-person/video) on PDP. | Private consultation: `Request Private Consultation` / `Let's Connect` (advisor selector, preferred callback window, private channel). | Direct call & messenger: `Call Now` (`tel:` with CallRail DNI) + `WhatsApp / Telegram / SMS` deep link with current page context in Hero and sticky mobile footer. |
| **Secondary CTA (Seller Funnel)** | `Book a Valuation` / `Get Free Market Report`. | `Sell With Us` / `Request Private Portfolio Appraisal`. | `What Is My [District] Home Worth?` address valuation lead magnet. |
| **Catalog & Map UX** | Mandatory **Split View**: list left + `MapLibre GL JS` + `PMTiles` right; **strictly horizontal top filter bar** (no vertical sidebar, no modal overlay, no ad injections); price pins, `Supercluster`, viewport `bbox` refresh on pan, `Draw on Map` polygon (`PostGIS ST_Within`). | Spacious 2-column editorial gallery; navigation by `Lifestyle` / `Destination` / `New Developments`; global currency (`USD`/`EUR`/`GBP`/`AED`) & unit (`sq ft`/`m²`) switchers; map hidden behind on-demand toggle. | Compact 3-column grid of personal/curated neighborhood inventory (minimal filters: price, `Active`/`Sold`, type); lazy-loaded map. |
| **Property Detail Page (PDP)** | Split panel: gallery + mandatory `Floor Plans` tab left; sticky right sidebar with price, Closing Cost / Mortgage calculator, `Schedule a Tour`, and mandatory compliance attribution block (`IDX`/`DMCC`/`Trakheesi`/`EİDS`). | Editorial photo story, click-to-load facade for video & Matterport (`play=0&wh=0`), explicit `Full`/`Partial` bath split and interior/lot units (`Acres`/`m²`), `Call for Price` support, accessible HTML/PDF dossier. | Expert's personal street/building commentary, gallery + floor plan, payment/closing cost calculator, prominent `Call / Message [Agent Name]`. |
| **Mandatory Modules** | Client account (Favorites, Saved Searches with price/status alerts), Agents & Offices directory, regional tax/mortgage calculator, automated feed sync. | Auth + NDA-gated `Private Exclusives / Off-Market` section, Research / Market Library, currency & locale switcher. | Hyperlocal neighborhood guides (`/neighborhoods/[slug]`), homepage market reports block, `Sold Archive`, named methodology block; `agents` collection capped to `1` active profile. |
| **GA4 + CallRail Events** | `search_executed`, `map_polygon_drawn`, `listing_viewed`, `saved_search_created`, `tour_requested`, `valuation_requested`, `phone_call_qualified`. | `collection_viewed`, `currency_switched`, `dossier_requested`, `private_access_applied`, `consultation_booked`, `advisor_contacted`. | `tel_click`, `whatsapp_click`, `telegram_click`, `sms_click`, `neighborhood_guide_read`, `valuation_lead_submitted`, `phone_call_qualified`. |

---

## 4. Canonical Data Model Requirements (Payload CMS v3.95+ & PostgreSQL/PostGIS)

### 4.1 Database & Plugin Architecture Invariants

- **Database Engine**: Strictly `PostgreSQL 16+` with `PostGIS` (`@payloadcms/db-postgres`, Docker base `ghcr.io/payloadcms/postgis-vector:latest`, `extensions: ['postgis']`, `idType: 'uuid'`, `blocksAsJSON: true`).
- **Migration Safety**: `push: false` MUST be enforced in production (prevents Drizzle from proposing to drop PostGIS `spatial_ref_sys`). Migrations MUST execute at container startup before starting Next.js, never during `pnpm build`.
- **Localization**: Native field-level localization via Payload `_locales` tables (`en`, `ru`, plus local market language e.g. `es`, `tr`, `el`, `sr`, `hy`, `ka`, `ar`, `th`).
- **Search / Indexing Rule**: Filterable and searchable listing attributes MUST live in top-level SQL columns or `_locales` (never solely inside `blocksAsJSON`/JSONB, since `query.operatorHandlers` such as `postgresUnaccent` do not apply to JSONB).
- **Versioning Regression Guard**: Pin `payload >= 3.95.0` (contains PR `#19332` / commit `b37843e` fixing GitHub Issue `#16729` where `point` fields broke `_v` version inserts on update) and enforce an automated integration/Playwright regression test on every CI run.
- **Approved Plugins**: `@payloadcms/plugin-multi-tenant` (`useBaseFilter: true`, `useTenantAccess: true`), `@payloadcms/plugin-seo`, `@payloadcms/plugin-redirects`, `@payloadcms/plugin-nested-docs`, `@payloadcms/storage-s3` (Cloudflare R2). `@payloadcms/plugin-search` is permitted ONLY for articles/guides and agent profiles, never for the faceted property catalog. `@payloadcms/plugin-form-builder` is **banned**.

### 4.2 Collections Schema (10 MVP Collections + Phase 1.1 `viewing-logs`)

| Collection | Core Fields (Merged v1.0 + Delta v2.0) | Indexing, Access & Behavioral Rules |
| :--- | :--- | :--- |
| **`tenants`** | `slug`, `domains[]`, `profile` (`'urban_agency' \| 'luxury' \| 'solo_agent'`), `marketRegion` (`'UAE' \| 'CY' \| 'ES' \| 'TH' \| 'ME' \| 'TR' \| 'RS' \| 'AM' \| 'GE' \| 'US' \| 'CA' \| 'UK' \| 'EU' \| 'AU'`), `defaultCurrency` (ISO 4217), `enabledCurrencies[]`, `areaUnit` (`'sqm' \| 'sqft'`), `roomCountDisplayMode` (`'bedrooms' \| 'post_soviet_total_rooms'`), `featureFlags` (JSONB), `brandTokens` (colors, fonts, logo `>=112px`), `legalConfig` (MLS/IDX disclaimer, ORN, entity registration, compliance tool disclaimer), `compliancePackConfig` (JSONB: `yetkiBelgesiNo`, `registarPosrednikaNo`, `cyprusLicenseNo`, `armeniaCertNo`, `amiLicenseNo`), `messengersConfig` (`whatsappE164`, `telegramBotUsername`, `telegramChannelUrl`, `viberE164`), `crmConfig` (encrypted server-only tokens). | Single record in standalone Contour B deploys; strict tenant isolation in Contour A. `profile` enforces allowed Hero/blocks/CTAs. |
| **`properties`** | **Core RESO DD 2.0**: `externalSource` (`'manual' \| 'reso' \| 'reapit' \| 'kyero' \| 'openimmo' \| 'bayut' \| 'reaxml'`), `externalId`, `listingKey`, `status` (`'active' \| 'pending' \| 'sold' \| 'rented' \| 'off_market' \| 'expired'`), `visibility` (`'public' \| 'private_client'`), `transactionType` (`'sale' \| 'rent'`), `priceAmount`, `priceCurrency`, `priceDisplayMode` (`'exact' \| 'from' \| 'call_for_price'`), `bedrooms`, `totalRooms`, `bathroomsFull`, `bathroomsPartial`, `interiorAreaSqm` (canonical `m²`, converted on render), `lotAreaSqm`, `propertyType`, `location` (`type: 'point'`, SRID 4326), `address` (incl. `hideStreetAddress`), `mediaGallery[]`, `floorPlans[]`, `videoUrl`, `matterportId`, `lifestyleTags[]`, `agentRef`, `neighborhoodRef`, `developmentRef`.<br>**`trustAndCadastre` group**: `cadastralCode`, `registryVerifyUrl` (1-click NAPR/RGZ/TKGM/DLD/e-Cadastre check), `titleDeedStatus` (`'issued_clean' \| 'off_plan_escrow' \| 'mortgage_release_required' \| 'leasehold_registered'`), `ownershipQuotaType` (`'freehold_foreign' \| 'freehold_local_only' \| 'leasehold_30yr' \| 'non_agricultural_verified'`), `lastVerifiedAt` (date), `autoExpireDays` (number, default `45`).<br>**`complianceMeta` group**: US/UK/UAE (`mlsAttributionName`, `mlsAttributionContact`, `mlsDisclaimerDate`, `ukTenure`, `ukLeaseYears`, `ukServiceCharge`, `ukGroundRent`, `ukCouncilTaxBand`, `ukEpcRating`, `ukMaterialInfoVerified`, `uaeTrakheesiPermit`, `uaeMadmounQrUrl`, `sellerOffMarketDisclosureSigned`) + Delta v2.0 (`trTasinmazNo`, `trEidsVerified`, `trEidsExpiryDate`, `cyTitleDeedRef`, `esRegionalTouristCode` [VUT/HUT/VFT — no annulled NRUA], `meBrokerageContractSigned`, `meLegalizationStatus` [`'legalized' \| 'in_process'`], `thForeignQuotaRemaining`).<br>**`commissionAndRelocation` group**: `commissionPayer` (`'seller' \| 'buyer' \| 'split_50_50' \| 'landlord' \| 'tenant' \| 'developer_0_buyer'`), `commissionRateText`, `vatIncluded`, `officialContractAvailable`, `addressRegistrationSupported` (`beli_karton` / `empadronamiento` / `ikamet`), `heatingType` (enum), `frameCondition` (`'black_frame' \| 'white_frame' \| 'green_frame' \| 'turnkey' \| 'renovated'`), `residencyNote` (`eligibleFlag`, `minThresholdAmount`, `lastCheckedDate`, `mandatoryDisclaimer`). | Composite B-Tree index via `afterSchemaInit`/`extendTable` on `(tenant_id, status, visibility, transaction_type, price_amount, bedrooms)`. Unique key `(tenant_id, external_source, external_id)` for idempotent upsert. PostGIS `GiST` index on `location`. `versions: { drafts: true }`. Strict `beforeChange` jurisdiction validation hooks. |
| **`locations`** | Nested hierarchy (`@payloadcms/plugin-nested-docs`): `Country -> City -> Neighborhood` (`/buy/limassol/germasogeia`), `boundaryPolygon` (GeoJSON Polygon for PostGIS `ST_Within`), editorial guide (Lexical), market stats, SEO metadata. | Primary hyperlocal SEO generator; canonical URL & `BreadcrumbList` source. |
| **`developments`** | Off-plan / new-build projects (UAE, Cyprus, Phuket, London): developer name, handover date, payment plan schedule, escrow account reference (UAE DLD / Turkey Güvenli Ödeme), related `properties` (`1:N`). | Linked from `properties.developmentRef`; supports project landing pages. |
| **`agents`** | Name, portrait media, rank (`Leadership` / `Associate` / `Solo`), `verifiedLicenseId` (BRN / Cyprus License / Registar / Yetki Belgesi), `dldRegisteredPhone` (UAE registered calling number), `phoneE164` (CallRail DNI compatible), `whatsappE164`, `telegramHandle`, `viberPhone`, `spokenLanguages[]` (`ru`, `en`, `el`, `es`, `tr`, `hy`, `ka`, `sr`, `ar`, `th`), specialization districts, deal stats, `sameAs[]` (Schema `Person`). | In `solo_agent` profile, validation limits active records to exactly `1`. |
| **`leads`** | Append-only intake: `type` (`'tour_request' \| 'private_consultation' \| 'valuation' \| 'callback' \| 'whatsapp_click' \| 'telegram_click' \| 'viber_click' \| 'viewing_protocol_request'`), `contactName`, `email`, `phoneE164`, `preferredTime`, `propertyRef`, `agentRef`, `utmParams`, `consentArtifact` (`{ ip, userAgent, timestamp, exactDisclosureTextHash, tcpaWrittenConsent, gdprMarketingConsent, inboundEnquiryVerified, originPageUrl }`), `crmSyncStatus` (`'pending' \| 'synced' \| 'failed'`), `crmExternalId`. | Written transactionally to Postgres FIRST; `afterChange` enqueues `payload-jobs` (`queue: 'crm-outbox'`). Immutable `consentArtifact` (update blocked). |
| **`testimonials`** | Verified reviews & closed deal case studies: quote, client label, external verification URL (`Google` / `Trustpilot` / `Zillow`), deal volume, district. | Never emits self-hosted `AggregateRating` Schema stars. |
| **`pages`** | Marketing & editorial pages built with Lexical + `blocksAsJSON: true` Page Builder blocks filtered strictly by `tenant.profile`. | `afterChange` triggers distributed Redis `revalidatePath` (old & new slug) + `revalidateTag`. Unique block `dbName` discipline. |
| **`media`** | Photos, floor plans, EPC certificates, accessible PDF brochures (text layer required for WCAG). Mandatory `alt` field at schema level. | `@payloadcms/storage-s3` (Cloudflare R2); `sharp` generates `card` (`640w`), `heroMobile` (`828w`), `heroDesktop` (`1920w`), `og` (`1200x630`) in AVIF/WebP with focal point. |
| **`private-clients`** | Auth-enabled collection for gated `luxury` / VOW catalog: saved searches, favorite collections, `ndaApproved` boolean, `ndaSignedAt`, suppression/opt-out flags. | Server-side Access Control: `visibility === 'private_client'` properties return `0` rows unless authenticated session has `ndaApproved === true`. |
| **`viewing-logs`** *(Phase 1.1)* | Lightweight append-only viewing protocol: `propertyRef`, `agentRef`, `clientName`, `clientPhoneHash`, `otpVerifiedAt`, `commissionTermsHash`, `signedPdfMediaRef`. | Deferred to Phase 1.1 after 2 paid pilots; provides documentary proof for Montenegro 9-month commission protection (`89/2025`) & Serbia/Turkey written viewing records. |

---

## 5. Functional Requirements

### 5.1 Multi-Tenancy & Profile Governance
- **FR-001**: The platform MUST isolate all tenant data (properties, leads, agents, locations, media, pages, private clients) using `@payloadcms/plugin-multi-tenant` (`useBaseFilter: true`, `useTenantAccess: true`) resolved by request hostname (`tenants.domains[]`), while seamlessly supporting single-tenant deployment (`1` tenant row) for Contour B Boilerplate buyers.
- **FR-002**: The platform MUST enforce `tenant.profile` (`urban_agency` | `luxury` | `solo_agent`) at both the Payload Admin schema/validation layer and Next.js RSC rendering layer, rejecting unsupported Page Builder blocks, filter overrides, or multi-agent rosters in `solo_agent` mode. In Demo/Showcase mode (`demoMode: true`), the platform MUST expose an isolated **Demo Profile Switcher** that swaps between seeded `urban_agency` and `luxury` demo tenants without mixing profile components on a single page.
- **FR-003**: The platform MUST store all interior/lot areas canonically in `m²` (`interiorAreaSqm`, `lotAreaSqm`) and prices with explicit ISO 4217 currency (`priceCurrency`), converting display units (`m²` ↔ `sq ft`) and currencies on render according to tenant settings and user preference.
- **FR-004**: The platform MUST support `roomCountDisplayMode` (`bedrooms` vs `post_soviet_total_rooms`) so markets like Armenia, Georgia, and Serbia display total rooms alongside bedrooms without confusing cross-border buyers.

### 5.2 Catalog, PostGIS Geo-Search & Self-Hosted Mapping
- **FR-005**: The catalog search API MUST execute bounding-box (`bbox`) and polygon (`Draw on Map` via `ST_Within`) spatial queries using PostgreSQL `PostGIS` with a `GiST` index on `properties.location` (SRID 4326) combined with composite B-Tree indexes.
- **FR-006**: Map pin responses MUST round GeoJSON coordinates to 6 decimal places (`~1 cm`) and strip non-pin fields to minimize payload weight; client rendering MUST use `MapLibre GL JS` (lazy-loaded via `next/dynamic({ ssr: false })`) with self-hosted `Protomaps PMTiles` stored on Cloudflare R2 (`Supercluster` for clustering). Static contact maps may optionally use free Google Maps Embed API.
- **FR-007**: In `urban_agency` Split View, filters MUST render in a horizontal top bar above the list/map pane—never in a vertical sidebar, never inside a modal overlay, and never interleaved with ad blocks.
- **FR-008**: Every PDP MUST display photo gallery, `Floor Plans` tab (when present), and click-to-load facades for video and Matterport 3D embeds (`play=0&wh=0`) so iframes never execute on initial page load.

### 5.3 Compliance-as-a-Moat (`beforeChange` Validation & Public Trust Gates)
- **FR-009 (Declarative Country Pack Registry — 6 Active Wave 1 Packs)**: Jurisdiction compliance rules, Closing Cost calculators, currency/locale defaults, official registry links, and feed mappings MUST be encapsulated as declarative `CountryPack` strategy modules keyed by `tenant.marketRegion` with isolated unit and golden-file tests so adding or modifying a jurisdiction never mutates core schemas or regresses other markets. Stage 1 MVP MUST ship with **6 active Wave 1 Country Packs**: **UAE (`UAE`)**, **Cyprus (`CY`)**, **Spain (`ES`)**, **Armenia (`AM`)**, **Turkey (`TR`)**, and **Georgia (`GE`)**. Wave 2 packs (`TH`, `ME`, `RS`, `UK`, `US`, `CA`) remain pluggable via the same interface.
- **FR-010 (UAE — DLD / Trakheesi / Circular 02-2026)**: When `marketRegion === 'UAE'`, publishing a listing to `active` MUST fail unless `uaeTrakheesiPermit`, `uaeMadmounQrUrl`, agency `ORN`, and agent `BRN` are populated. The PDP MUST render a scannable Madmoun QR code and DLD permit details. All outbound lead capture MUST record `consentArtifact.inboundEnquiryVerified = true` and `originPageUrl` as audit proof against `DLD Circular 02-2026` cold-calling penalties (`AED 50,000`).
- **FR-011 (Cyprus — Law 71(I)/2010, VAT & Title Deeds)**: When `marketRegion === 'CY'`, tenant `cyprusLicenseNo` MUST be rendered publicly in the site footer and agent cards, and every sale listing MUST declare `titleDeedStatus` (`issued_clean`, `off_plan_escrow`, `mortgage_release_required`) and `cyTitleDeedRef`. The Closing Cost calculator MUST support Cyprus `5%` reduced primary-residence VAT vs `19%` standard VAT, Transfer Fees, and Stamp Duty.
- **FR-012 (Spain — RDL 29/2026, ITP/IVA & Sentencia 620/2026)**: When `marketRegion === 'ES'` and `transactionType === 'rent'`, `beforeChange` MUST block saving `commissionPayer === 'tenant'`. Short-term rental listings MUST require regional license code `esRegionalTouristCode` (`VUT`/`HUT`/`VFT`), display Energy Certificate (`CEE`) rating, and MUST NOT reference the judicially annulled `NRUA` registry or abolished Golden Visa.
- **FR-013 (Turkey — EİDS v2.3, Tapu & Güvenli Ödeme)**: When `marketRegion === 'TR'`, publishing to `active` MUST fail unless `trTasinmazNo`, `trEidsVerified === true`, and `yetkiBelgesiNo` are present. The PDP MUST display Tapu/İskan status, explicit statutory commission cap disclosure (`4% + 20% KDV` sale / `1 month + 20% KDV` rent), `Tapuda Güvenli Ödeme Sistemi` escrow notice, `closed_district` / Ikamet / Citizenship threshold disclaimers (`lastCheckedDate`), and enforce KVKK consent gating.
- **FR-013a (Armenia — E-Cadastre, Post-Soviet Room Mode & AMD/USD)**: When `marketRegion === 'AM'`, listings MUST support `cadastralCode` + 1-click E-Cadastre verification URL (`e-cadastre.am`), agency registration/certificate badge (`armeniaCertNo`), `roomCountDisplayMode = 'post_soviet_total_rooms'`, AMD/USD dual-currency rendering, notary + Cadastre state registration fee breakdown in Closing Cost calculator, and Telegram/WhatsApp corporate bot funnel (strictly zero unofficial `List.am` scraping).
- **FR-013b (Georgia — NAPR Public Registry, Shell Condition & Non-Agri Verification)**: When `marketRegion === 'GE'`, listings MUST support `cadastralCode` + 1-click `napr.gov.ge` extract link, explicit `ownershipQuotaType` (`non_agricultural_verified` guard for foreign land/house purchases), `frameCondition` (`black_frame` / `white_frame` / `green_frame` / `turnkey`), USD/GEL dual-currency display, `0%` transfer tax + NAPR registration (`150–200 GEL`) + notary/translation breakdown in Closing Cost calculator, and Telegram/WhatsApp corporate bot funnel (strictly zero unofficial `MyHome.ge`/`SS.ge` scraping).
- **FR-014 (Montenegro — Laws 89/2025 & 91/2025, Wave 2)**: When `marketRegion === 'ME'`, publishing to `active` MUST fail unless `meBrokerageContractSigned === true` (Art. 25) and `meLegalizationStatus` is declared.
- **FR-015 (Thailand & Bali — Anti-Nominee Safety Gate, Wave 2)**: When `marketRegion === 'TH'`, listings MUST declare `ownershipQuotaType` restricted to legal foreign condo quota (`freehold_foreign` + `thForeignQuotaRemaining`) or registered `leasehold_30yr`; promoting nominee company land ownership MUST be disallowed in schema options and editorial validation.
- **FR-016 (UK — DMCC Act 2024, Wave 2)**: When `marketRegion === 'UK'`, publishing to `active` MUST fail unless full price, `ukTenure`, `ukLeaseYears` (for leasehold), `ukServiceCharge`, `ukGroundRent`, `ukCouncilTaxBand`, `ukEpcRating`, and `ukMaterialInfoVerified === true` are rendered directly on the HTML page (never hidden inside a PDF).
- **FR-017 (US/CA — IDX, Fair Housing, TCPA, Zillow LAS, Wave 2)**: When `marketRegion === 'US'` or `'CA'`, PDPs MUST display `mlsAttributionName`, `mlsAttributionContact`, MLS logo/disclaimer (`>= 7pt`) with last sync timestamp, respect `hideStreetAddress`/AVM flags, display the NAR Buyer Representation Agreement notice on tour forms, enforce NDA + auth gating on `private_client` listings (`sellerOffMarketDisclosureSigned`) to comply with Zillow LAS, and record the 5-component TCPA `consentArtifact` + global `STOP` suppression list sync.

### 5.4 Lead Capture, Telegram-First Funnel & Zero-Lead-Drop CRM Outbox
- **FR-018 (Transactional Lead Capture)**: All public inquiry forms MUST submit through a typed Next.js Server Action validated with `Zod`, protected by `Cloudflare Turnstile`, server-side rate limiting, and honeypot fields—never `@payloadcms/plugin-form-builder`. Every submission MUST commit to PostgreSQL `leads` with an immutable `consentArtifact` before acknowledging success.
- **FR-019 (Corporate Telegram & WhatsApp Deep-Link Funnel)**: Every profile MUST support corporate messenger CTAs (`https://t.me/<agency_bot>?start=prop_<id>_utm_<src>`, WhatsApp E.164 deep links, and Viber where enabled) that record a `telegram_click` / `whatsapp_click` / `viber_click` lead event with `inboundEnquiryVerified: true` and dispatch it to `crm-outbox` so agents cannot siphon leads into personal chats.
- **FR-020 (Telegram Anti-Phishing Rule)**: Corporate Telegram bot flows MUST strictly prohibit redirecting users to external payment links or requesting deposits inside Telegram. All bot tokens and CRM secrets MUST be stored exclusively in server-side env vars (never `NEXT_PUBLIC_*`).
- **FR-021 (Payload Jobs Queue Outbox)**: An `afterChange` hook on `leads` MUST enqueue delivery into `payload-jobs` (`queue: 'crm-outbox'`, `enableConcurrencyControl: true`) with exponential backoff retries and operator failure alerting.
- **FR-022 (Pluggable CRM Adapters)**: `crm-outbox` MUST ship with adapters for:
  - **Bitrix24** (`crm.lead.add`)
  - **Kommo / amoCRM** (`REST API v4`)
  - **Follow Up Boss** (strictly `POST /v1/events` with `X-System`/`X-System-Key` headers and HMAC-SHA256 `FUB-Signature` webhook verification responding `2xx` within 10s)
  - **Generic Signed Webhook** (for HubSpot, Pipedrive, PropSpace, Reapit, Zapier/Make).

### 5.5 Feed Ingestion & Clean Outbound XML Feeds
- **FR-023 (Ingestion Adapter Interface — Wave 1 Suite)**: External listing sync MUST be isolated behind a pluggable `IngestionAdapter` interface executed via scheduled `payload-jobs` with idempotent upsert on `(tenant_id, external_source, external_id)` and stale-listing deletion/archival within 24h. Stage 1 MVP ships with modular adapters for the 6 Wave 1 markets: `bayut-pf-xml` (UAE), `kyero-v3.9.1` (Cyprus & Spain), and `generic-regional-xml` (Armenia, Georgia, Turkey), while preserving the interface for Wave 2 `Repliers RESO DD 2.0`, `Reapit`, and `OpenImmo`.
- **FR-024 (Atomic Outbound XML/JSON Feeds)**: The platform MUST expose `/api/feeds/[tenantSlug]/[format]` (where `[format]` includes extension: `bayut.xml`, `propertyfinder.xml`, `kyero-v3.9.1.xml`, `idealista.json`, `generic-regional.xml`, `generic-regional.json` covering Armenia, Georgia, and Turkey compliant agency feeds). Before replacing a published feed, the generator MUST validate the output against the target schema (XSD/JSON Schema) and perform an atomic swap so malformed records never wipe an agency's live portal inventory.
- **FR-025 (Freshness Auto-Expiry)**: A daily Payload Job MUST inspect `properties.lastVerifiedAt` against the resolved expiry window using strict precedence: `property.trustAndCadastre.autoExpireDays ?? tenant.legalConfig.autoExpireDays[transactionType] ?? countryPack.defaultAutoExpireDays[transactionType]` (defaults: `45` days; `30` days for UAE rentals), transitioning overdue unverified listings out of public `active` visibility to eliminate stale bait-and-switch ads.

### 5.6 Relocator Trust & Closing-Cost Transparency
- **FR-026 (Registry Verification & Freshness Badge)**: Every PDP with `trustAndCadastre` populated MUST display a 1-click outbound `registryVerifyUrl` link to the official state cadastre/land registry (`DLD`, `Cyprus DLS`, `Registro ES`, `e-Cadastre AM`, `TKGM TR`, `NAPR GE`), `cadastralCode`, `titleDeedStatus`, `frameCondition` (for markets with black/white/green shell construction), and `lastVerifiedAt` date.
- **FR-027 (All-in Closing Cost Calculator)**: Every PDP MUST render a declarative, `CountryPack`-configured All-in Closing Cost breakdown adjacent to the price for all 6 Wave 1 markets: **UAE** (`4%` DLD + AED 250 Title Deed + AED 250 map + AED `4,000+VAT` trustee fee `>= AED 500k` or AED `2,000+VAT` `< AED 500k` + `0.25%` mortgage reg `+ AED 290` DLD admin fee), **Cyprus** (`5%` reduced / `19%` standard VAT or progressive Transfer Fees + Stamp Duty), **Spain** (regional `6–10%` ITP or `10%` IVA + `1.2–1.5%` AJD + notary/registry), **Armenia** (notary + E-Cadastre registration + annual property tax note), **Turkey** (`4%` Tapu Harcı + Döner Sermaye + appraisal + `4%+20% KDV` statutory commission disclosure), and **Georgia** (`0%` transfer tax + `150–200 GEL` NAPR registration + notary/translation), plus explicit `commissionPayer` and a safe-payment checklist (bank escrow, `Güvenli Ödeme`, warning against cash handoffs to agents).
- **FR-028 (Relocator Filters & Residency Disclaimer)**: Catalog search MUST support filtering by `addressRegistrationSupported` (`beli karton` / `empadronamiento` / `ikamet`), `officialContractAvailable`, `titleDeedStatus`, and `ownershipQuotaType`. Any `residencyNote` displayed MUST include `lastCheckedDate` and a mandatory non-guarantee legal disclaimer.
- **FR-029 (Bilingual/Multilingual Graceful Fallback)**: If a listing or editorial guide lacks a translation in the visitor's active locale, the frontend MUST fall back to the tenant's primary locale with a quiet inline language label rather than rendering blank content.

### 5.7 Faceted SEO, Server-Rendered JSON-LD & Distributed Cache
- **FR-030 (Canonical Faceted Routing)**: Only clean canonical paths derived from `locations` and `properties` in fixed segment order (e.g. `/[locale]/buy/[city]/[neighborhood]/[propertyType]`) MUST be indexable. Dynamic map/sort/price-range filters MUST use URL fragments (`#bbox=...&priceMin=...`) or `robots.txt` `Disallow` rules with `&` delimiters and `rel="canonical"` pointing to the parent clean route.
- **FR-031 (Honest HTTP 404 on Empty Facets)**: Empty or invalid filter combinations and out-of-range pagination URLs MUST return server-side `HTTP 404` on their own URL without redirecting to a generic `/404` page.
- **FR-032 (Server-Rendered HTML & JSON-LD Graph for AI Crawlers)**: Listings, key specs, compliance disclosures, and linked JSON-LD (`RealEstateAgent` with consistent `@id` and GBP-matching NAP, `Person` for agents, `BreadcrumbList`, and `RealEstateListing` → `mainEntity` Residence + `Offer` in ISO 4217 synced to live status) MUST be emitted in initial server HTML (RSC) so non-JS AI crawlers (`GPTBot`, `OAI-SearchBot`, `PerplexityBot`, `ClaudeBot`) parse them completely.
- **FR-033 (Distributed Redis Cache Invalidation)**: Next.js Data Cache and Full Route Cache MUST use `@neshca/cache-handler` backed by Redis (`cacheMaxMemorySize: 0`) so `revalidateTag()` and `revalidatePath()` triggered by Payload `afterChange` hooks or feed syncs invalidate instantaneously across all HA replicas.

### 5.8 Security, Privacy & Zero Lock-In Export
- **FR-034 (Privacy & Consent Gate — GDPR / CPRA / KVKK)**: Analytics and marketing pixels (GA4, Meta, CallRail DNI) MUST remain gated until explicit visitor consent where required by `tenant.marketRegion`. Admin MUST provide a data-subject export and erasure endpoint for `leads` and `private-clients` PII while preserving anonymized legal compliance audit hashes where required by statute.
- **FR-035 (Admin Security & Secret Hygiene)**: All `@payloadcms/*` packages MUST stay pinned at `>= 3.95.0` on matching versions. All webhook, revalidation, CRM, and bot secrets MUST be server-only environment variables (`process.env.*` without `NEXT_PUBLIC_`).
- **FR-036 (Zero Lock-In Tenant Export)**: Platform operators MUST have a documented CLI/script to export a single tenant's PostgreSQL slice, Cloudflare R2 media objects, and standalone codebase configuration to fulfill the contractual Zero Lock-in SLA.

---

## 6. Non-Functional Requirements & Acceptance Criteria

| ID | Category | Measurable Target | Enforcement Mechanism |
| :--- | :--- | :--- | :--- |
| **NFR-001** | Mobile LCP | `<= 2.2 s` lab (throttled 4G); `<= 2.5 s` p75 CrUX | Eager `<img>` with `fetchpriority="high"`, no `loading="lazy"` on LCP, no CSS background hero, AVIF/WebP via R2 + `sharp`, zero mobile video autoplay. |
| **NFR-002** | Mobile INP & JS Weight | `INP <= 150 ms`; initial JS `< 180 KB` gzip | RSC-first catalog & PDP, `next/dynamic({ ssr: false })` for MapLibre, click-to-load Matterport facade, Cloudflare Turnstile (`~22 KB`) instead of reCAPTCHA. |
| **NFR-003** | Visual Stability (CLS) | `CLS <= 0.05` | Explicit `width`/`height` or `aspect-ratio` on all media/maps/banners; `next/font` with `size-adjust`. |
| **NFR-004** | Spatial & Filter Latency | `p95 <= 80 ms` on `100,000` properties (`bbox` + 5 filters) | PostGIS `GiST` index + composite B-Tree indexes + 6-decimal GeoJSON pin stripping. |
| **NFR-005** | Lead Durability | `0` dropped leads during a `6-hour` CRM outage | Transactional Postgres insert → Payload Jobs Queue `crm-outbox` with exponential retry + failure alert. |
| **NFR-006** | Accessibility | Native **WCAG 2.1 AA** (`0` critical/serious `axe-core` violations) | Mandatory `alt`, `>= 4.5:1` contrast, keyboard-navigable filters/map/modals, text-layer PDFs, zero JS overlay widgets. |
| **NFR-007** | Security & Patching | `0` critical/high CVEs (`pnpm audit`), green Playwright E2E | `payload >= 3.95.0`, weekly Dependabot/Renovate, automated E2E test covering versioned `point` field update (Issue `#16729` guard). |
| **NFR-008** | Cluster Cache Coherence | `< 2 s` propagation of price/status updates across `>= 2` replicas | Redis `@neshca/cache-handler` (`cacheMaxMemorySize: 0`) verified by multi-instance CI smoke test. |
| **NFR-009** | Disaster Recovery | Daily automated Postgres PITR snapshots + quarterly restore drill | IaC (Docker Compose + Terraform/Coolify) documented from Day 1 to enable 1-week Engineer #1 handover. |
| **NFR-010** | Infrastructure Budget | Stage 0 `<= $30/mo`; Tier A `<= $199/mo`; Tier B (20 clients) `<= $356/mo` | Hetzner post-June 2026 topology (`CPX` app + dedicated `CCX` PostGIS DB + `CX` Redis/Jobs + Cloudflare R2 zero-egress + PMTiles). |

---

## 7. Phased Delivery & Go/No-Go Commercial Gates

1. **Stage 1 — 6-Week Full Multi-Tenant MVP Core *(Active Target for `/speckit.full-plan`)***:
   - Full `real-estate-payload-core` v2.1: 10 canonical collections, strict 3-profile engine (`urban_agency`, `luxury`, `solo_agent`) + **Demo Profile Switcher** (`urban_agency` ↔ `luxury` in `demoMode: true`), PostGIS Split View + MapLibre/PMTiles, Redis HA cache (`@neshca/cache-handler`), Cloudflare R2 media pipeline, **6 active Wave 1 Country Packs** (`UAE`, `CY`, `ES`, `AM`, `TR`, `GE`) via declarative Strategy Pattern + golden-file tests, Wave 1 ingestion & atomic outbound feed adapters (`bayut`, `propertyfinder`, `kyero-v3.9.1`, `idealista-json`, `generic-regional`), `crm-outbox` (`Bitrix24`, `Kommo`, `Follow Up Boss`, Generic Webhook), Telegram/WhatsApp corporate bot funnel, Turnstile + `consentArtifact`, canonical faceted SEO + JSON-LD, WCAG 2.1 AA CI suite, Zero Lock-in tenant export CLI, and Docker/Coolify/Terraform deployment kit.
   - **Operational Sales Gate (Commercial Discipline)**: Maintain the `$1,000` direct out-of-pocket spend cap during initial outreach and validate commercial pull (`>= 2` paid Contour A pilots or `>= 5` Contour B `$799` pre-orders) using seeded multi-country demo tenants (`urban_agency` + `luxury` switcher) on a `$30/mo` `CX33` staging node before scaling to Tier A/B paid clusters.
2. **Stage 1.1 — Commission Protection & Hardening (Post-2 Paid Pilots)**:
   - Add append-only `viewing-logs` collection with OTP verification and signed PDF hash.
3. **Stage 2 — Contour B Storefront & Wave 2 Country Packs (Months 3–6)**:
   - Launch B2B Developer Boilerplate storefront (`$499 / $799 / $1,499` via Paddle + Polar.sh backup) targeting global & regional web studios.
   - Activate Wave 2 Country Packs (`TH`, `ME`, `RS`, `UK`, `US`, `CA`) via the existing `CountryPack` registry **strictly after 2 prepaid pilots per target country**.

---

## 8. Edge Cases & Failure Modes

- **PostGIS `point` field on draft/version updates**: Covered by `payload >= 3.95.0` and mandatory Playwright/integration test updating a published listing's coordinates and saving a new draft version.
- **Malformed XML/JSON feed breaking live portal listings**: Outbound `/api/feeds/[tenantSlug]/[format].xml` validates generated payloads against XSD/JSON Schema before atomic swap; on failure, serves last known good artifact and triggers an operator alert.
- **Multi-jurisdiction regression across 6 Wave 1 Country Packs**: Mitigated by strict Strategy Pattern isolation (`packages/country-packs/{uae,cy,es,am,tr,ge}`), zero cross-country conditionals inside shared components, and per-country golden-file unit tests (`beforeChange` blockers, Closing Cost formulas, XML feed snapshots) running on every PR.
- **External CRM downtime or rate-limit throttling**: `leads` persists first in Postgres; `crm-outbox` retries with exponential backoff (respecting FUB `250 req/10s` limits with `X-System` headers) and alerts operator if stuck `> 30 min`.
- **Cloudflare Turnstile farm bypass**: Server-side Zod validation, IP/session rate limiting, and honeypot fields remain enforced independently of Turnstile.
- **Multi-replica stale prices after sale/price drop**: All Next.js replicas disable in-memory route caching (`cacheMaxMemorySize: 0`) and share Redis cache state; Payload `afterChange` triggers tag invalidation immediately.
- **Multi-tenant Reapit ID collisions (UK)**: External IDs from Reapit are stored as composite `customerId:entityType:id` inside `externalId`.
- **Expired listings remaining indexed**: Auto-expiry job transitions overdue unverified listings to `expired`, updating JSON-LD `Offer.availability` and removing them from active catalog queries.

---

## 9. Clarifications Resolved (SpecKit Phase 2 Log — 2026-12-11)

All high-impact product and architecture clarifications have been resolved and locked into Sections 1, 3, 5, 7, and 8:

1. **Q1 — Wave 1 Active Country Packs & Feed Adapters**: **All 6 Wave 1 jurisdictions** (`UAE`, `Cyprus`, `Spain`, `Armenia`, `Turkey`, `Georgia`) are included in Stage 1 MVP via a strict declarative `CountryPack` Strategy Pattern + golden-file test harness (leveraging AI-assisted engineering velocity while preventing cross-country coupling or core collection bloat).
2. **Q2 — Immediate `/speckit.full-plan` Build Target**: **Stage 1 — Full 6-Week Multi-Tenant MVP Core** (all 10 collections, 3 strict profiles, 6 Wave 1 Country Packs & feed adapters, Redis HA cache, PostGIS Split View + MapLibre/PMTiles, `crm-outbox`, Contour B Docker/Coolify/Terraform kit), while retaining the `$1,000` direct spend Stop-Loss guardrail on commercial rollout.
3. **Q3 — Outreach / Demo Showcase Profile**: **Both `urban_agency` and `luxury` via an isolated Demo Profile Switcher** when `demoMode: true`, while preserving the strict single-profile invariant (`urban_agency` | `luxury` | `solo_agent`) for every production tenant (`demoMode: false`).
