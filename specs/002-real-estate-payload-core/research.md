# Phase 0 Architecture Research & Decisions: `real-estate-payload-core`

- **Feature**: `002-real-estate-payload-core` (v2.1 — Stage 1 Full 6-Week Multi-Tenant MVP)
- **Date**: 2026-12-11
- **Inputs**: `spec.md` (v2.1), `business-plan.md` (v1.0), Forensic Audits v1.0 & Delta v2.0

---

## 1. Core Platform & Framework Pinning

### Decision 1.1 — Payload CMS `>= 3.95.0` + Next.js `16.x` + React `19.3.x`
- **Decision**: Pin all `@payloadcms/*` packages to the exact same version `>= 3.95.0` (MIT) running inside Next.js `16.x` (`output: 'standalone'`), React `19.3.x`, Node.js `24 LTS (>=24.22.3)`, `pnpm 10.x`.
- **Rationale**:
  - `payload >= 3.95.0` includes PR `#19332` (commit `b37843e`), fixing GitHub Issue `#16729` where saving draft versions (`versions: { drafts: true }`) on collections with `type: 'point'` fields failed on PostgreSQL/PostGIS updates.
  - Eliminates prior 2025/2026 Payload CVEs and avoids Payload 4.0 beta instability while staying forward-compatible (Lexical rich text only, plain Tailwind CSS v4 without `.scss`, isolated `next/navigation` boundaries).
- **Guardrail**: CI runs an automated Playwright + integration regression test that creates a published listing with coordinates, modifies `location`, and saves a new draft version (`NFR-007`).

### Decision 1.2 — PostgreSQL 16+ + PostGIS (`push: false`, `blocksAsJSON: true`, Top-Level Filter Columns)
- **Decision**: Use `@payloadcms/db-postgres` on `ghcr.io/payloadcms/postgis-vector:latest` with `idType: 'uuid'`, `extensions: ['postgis']`, `blocksAsJSON: true`, and `push: false` in production.
- **Rationale**:
  - `push: false` prevents Drizzle Kit from proposing `DROP TABLE spatial_ref_sys` (PostGIS metadata table).
  - `blocksAsJSON: true` dramatically shrinks SQL join explosions on marketing `pages` blocks.
  - Because Payload query operators (`postgresUnaccent`, range comparisons, GiST) do not operate efficiently inside JSONB blocks, all filterable/searchable listing attributes (`priceAmount`, `bedrooms`, `totalRooms`, `interiorAreaSqm`, `status`, `visibility`, `transactionType`, `location`, `addressRegistrationSupported`, `titleDeedStatus`, `ownershipQuotaType`) live in top-level SQL columns or `_locales` tables with composite B-Tree + PostGIS `GiST` indexes via `afterSchemaInit`/`extendTable`.
  - Migrations execute in the container startup entrypoint (`entrypoint.sh` → `pnpm payload migrate`) before Next.js starts—never during `pnpm build` (ensures zero DB dependency at image build time and clean Contour B deploys).

### Decision 1.3 — Explicit Removal of `@payloadcms/plugin-form-builder`
- **Decision**: Ban `@payloadcms/plugin-form-builder`. All public lead capture goes through a strongly typed Next.js Server Action (`submitLeadAction`) + `Zod` + `Cloudflare Turnstile` (`~22 KB`) + IP/session rate limiting + honeypot → transactional insert into append-only `leads` collection → `afterChange` enqueue into `payload-jobs` (`queue: 'crm-outbox'`).
- **Rationale**: Eliminates RCE surface (`CVE-2026-105857`) and guarantees immutable, typed `consentArtifact` capture (`inboundEnquiryVerified`, `exactDisclosureTextHash`, `tcpaWrittenConsent`, `gdprMarketingConsent`, `originPageUrl`, `ip`, `userAgent`, `timestamp`).

---

## 2. Declarative 6-Country Wave 1 Strategy Pattern (`UAE`, `CY`, `ES`, `AM`, `TR`, `GE`)

### Decision 2.1 — Isolated `packages/country-packs` Strategy Registry
- **Decision**: Encapsulate all country-specific compliance validation, Closing Cost formulas, official cadastre verification URL builders, currency/unit/room-count defaults, legal disclaimers, and outbound feed mappers behind a single typed `CountryPack` interface in `packages/country-packs/{uae,cy,es,am,tr,ge}`.
- **Rationale**:
  - Expanding Stage 1 MVP from 1 to **6 Wave 1 jurisdictions** (`UAE`, `CY`, `ES`, `AM`, `TR`, `GE`) captures both Contour A high-ticket sales brokerages (Dubai, Cyprus, Spain, Export Turkey) and Contour B regional studio demand (Armenia, Georgia, Turkey) immediately.
  - Without strict isolation, 6 countries cause `if (region === ...)` spaghetti across Payload hooks and React components.
  - With Strategy Pattern + per-country golden-file unit tests (`beforeChange` block/allow matrix, closing cost calculator fixtures, XML/JSON feed snapshots), each pack is deterministic, independently testable, and adds zero coupling to core collections.

### Decision 2.2 — Wave 1 Country Specifics Verified
| Market | Mandatory Pre-Publish Blocker (`status: 'active'`) | Registry 1-Click Link | Closing Cost Formula | Feed Format |
| :--- | :--- | :--- | :--- | :--- |
| **`UAE`** | `uaeTrakheesiPermit`, `uaeMadmounQrUrl`, tenant `ORN`, agent `BRN` | DLD Madmoun QR / Dubai REST | `4%` DLD + AED 250 Title Deed + AED 250 Map + AED `4,000+5% VAT` Trustee (`>= AED 500k`) + `0.25%` mortgage reg | `bayut`, `propertyfinder` XML |
| **`CY`** | Tenant `cyprusLicenseNo`, `titleDeedStatus`, `cyTitleDeedRef` (for sales) | Cyprus DLS Portal (`portal.dls.moi.gov.cy`) | `5%` reduced primary-residence VAT vs `19%` standard VAT (new build) OR progressive Transfer Fee + Stamp Duty (resale) | `kyero-v3.9.1` XML |
| **`ES`** | Block `commissionPayer === 'tenant'` on `rent` (`RDL 29/2026`); require `esRegionalTouristCode` (`VUT`/`HUT`/`VFT`) on STR; block `NRUA`/Golden Visa claims | Registradores (`registradores.org`) | Regional `ITP` (`6–10%` configurable by autonomous community) OR `10%` IVA + `1.2–1.5%` AJD + notary/registry | `kyero-v3.9.1` XML, `idealista-json` |
| **`AM`** | Valid agency badge (`armeniaCertNo`) if licensed; `roomCountDisplayMode: 'post_soviet_total_rooms'` | Armenia E-Cadastre (`e-cadastre.am`) | State Cadastre registration + notary fees + annual property tax estimate (`AMD`/`USD` dual display) | `generic-regional` XML/JSON (no `List.am` scraper) |
| **`TR`** | `trTasinmazNo`, `trEidsVerified === true`, tenant `yetkiBelgesiNo`, Tapu/İskan status | TKGM Parsel Sorgu (`parselsorgu.tkgm.gov.tr`) | `4%` Tapu Harcı + Döner Sermaye + appraisal + statutory commission cap (`4%+20% KDV` sale / `1 mo+20% KDV` rent) + `Güvenli Ödeme` notice + `closed_district`/Ikamet disclaimer | `generic-regional` XML/JSON |
| **`GE`** | `cadastralCode`, explicit `ownershipQuotaType` (`non_agricultural_verified` guard for foreign land/houses), `frameCondition` | NAPR Public Registry (`napr.gov.ge`) | `0%` transfer tax + `150–200 GEL` NAPR registration + notary/translation (`USD`/`GEL` dual display) | `generic-regional` XML/JSON (no `MyHome.ge`/`SS.ge` scraper) |

---

## 3. Mapping, Caching & Zero-Egress Media

### Decision 3.1 — Self-Hosted `MapLibre GL JS` + `Protomaps PMTiles` on Cloudflare R2
- **Decision**: Render Split View maps using `MapLibre GL JS` (dynamically imported via `next/dynamic({ ssr: false })`) reading regional `Protomaps PMTiles` vector archives hosted on Cloudflare R2 (`$0` egress), clustered via `Supercluster`.
- **Rationale**: Avoids `$7–$10/1,000` map loads (Google Maps JS API / Mapbox), keeps initial JS `< 180 KB` gzip (`NFR-002`), and supports `Draw on Map` polygon queries backed by PostGIS `ST_Within` (`NFR-004`).

### Decision 3.2 — Distributed Next.js Cache via `@neshca/cache-handler` + Redis
- **Decision**: Configure Next.js `cacheHandler` with `@neshca/cache-handler` backed by Redis and `cacheMaxMemorySize: 0`.
- **Rationale**: In HA Tier B/C clusters (`2+` Next.js CPX replicas behind Hetzner `LB11`), default filesystem/in-memory cache causes stale prices/sold badges across replicas. Redis ensures `< 2s` global invalidation on `revalidateTag()` / `revalidatePath()` (`NFR-008`).

### Decision 3.3 — Strict Single-Profile Production Enforcement + Isolated Demo Switcher
- **Decision**: Production tenants (`demoMode: false`) enforce `tenant.profile` (`urban_agency` | `luxury` | `solo_agent`) at Payload schema validation and RSC route layout level. When `demoMode: true`, a dedicated Demo Switcher swaps tenant context cleanly between seeded `urban_agency` and `luxury` tenants (via cookie/query route resolver mapped to separate seeded tenant slugs) so no page ever mixes conflicting profile widgets.

---

## 4. Infrastructure & Commercial Alignment

### Decision 4.1 — Hetzner Post-June 2026 Topology + Contour B Portability
- **Staging / Outreach Demo (`$30/mo`)**: `1× CX33` (Docker Compose: App + PostGIS + Redis + Caddy) + Cloudflare R2 + PMTiles. Stays strictly within the `$1,000` 30-day Stop-Loss budget while running live multi-country demos (`urban_agency` ↔ `luxury`).
- **Tier A (`1–5` clients, `$199/mo`)**: `1× CPX32` (App) + `1× CCX23` (Dedicated PostGIS DB) + `1× CX23` (Redis + Jobs Worker) + R2 + daily PITR backups.
- **Tier B HA (`6–20` clients, `$356/mo`)**: `2× CPX32` + `LB11` + `1× CCX33` + `1× CX33` + R2 + Prometheus/Uptime/PITR.
- **Contour B Standalone Kit**: Identical codebase ships with single-tenant `docker-compose.standalone.yml`, Coolify template, Terraform Hetzner module, and Zero Lock-in tenant export CLI (`scripts/export-tenant.ts`).
