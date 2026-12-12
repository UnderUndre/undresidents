# Task Breakdown & Agent Dispatch Plan: `real-estate-payload-core`

- **Feature**: `002-real-estate-payload-core` (Stage 1 — Full 6-Week Multi-Tenant MVP, v2.1)
- **Inputs**: `spec.md` (v2.1), `business-plan.md` (v1.0), `plan.md`, `data-model.md`, `contracts/*`, `research.md`, `quickstart.md`
- **Total Tasks**: `57` (organized across 8 phases with 6 parallel lanes)
- **Canonical SpecKit Agent Tags**: `[SETUP]`, `[DB]`, `[BE]`, `[FE]`, `[SEO]`, `[OPS]`, `[SEC]`, `[PERF]`, `[E2E]`

---

## 1. Shared Files & Ownership Rules (Conflict Prevention)

Every shared file has a **single designated owner** per wave with explicit dependency handoffs to prevent parallel write races:

| Shared File | Owner Agent | Handoff / Lock Rule |
| :--- | :--- | :--- |
| `pnpm-workspace.yaml`, `package.json`, `tsconfig.base.json` | `[SETUP]` | Locked in `T001` before any parallel lane begins |
| `packages/core-types/src/index.ts` | `[BE]` | Frozen in `T007`; all downstream packages import read-only |
| `apps/web/src/collections/Properties.ts` | `[DB]` → `[BE]` | Created by `[DB]` in `T014`; compliance `beforeChange` hook wired strictly after `T014` in `T026` |
| `apps/web/src/jobs/index.ts` & `apps/web/src/payload.config.ts` | `[BE]` | Collections/plugins registered in `T017`; `crm-outbox` wired in `T040`; feed/expiry jobs appended strictly after `T040` in `T043` (`T040 → T043`) |
| `apps/web/next.config.ts` & `apps/web/cache-handler.mjs` | `[OPS]` | Configured in `T005`; Redis cache handler wired in `T045` |
| `apps/web/src/app/(frontend)/[locale]/layout.tsx` | `[FE]` | Owned exclusively by `[FE]` in `T031` |
| `packages/country-packs/src/registry.ts` | `[BE]` | Isolated folders (`uae/`, `cy/`, `es/`, `am/`, `tr/`, `ge/`) built in parallel (`T020`–`T025`), aggregated in `T026` |

---

## 2. Phased Task List

### Phase 1: Workspace Bootstrap, Container & Supply-Chain Foundation (Week 1 Start)
- [ ] **T001** `[SETUP]` Initialize `pnpm 10.x` monorepo (`pnpm-workspace.yaml`, root `package.json`, `tsconfig.base.json`, ESLint + Prettier, strict TypeScript 5.9, Node 24 LTS engine pin).
- [ ] **T002** `[SEC]` `[P]` Create `.env.example` documenting all server-only secrets (Postgres, Redis, R2, Turnstile, Telegram bot, CRM keys, `DEMO_MODE`) with zero `NEXT_PUBLIC_*` secret leaks (`FR-035`).
- [ ] **T003** `[OPS]` `[P]` Provision local Docker dev stack `infra/docker/docker-compose.dev.yml` (`ghcr.io/payloadcms/postgis-vector:latest`, Redis 7, MinIO S3/R2 emulator).
- [ ] **T004** `[SETUP]` Bootstrap `apps/web` with pinned `Payload CMS >= 3.95.0` (matching versions across all `@payloadcms/*`, NO `@payloadcms/plugin-form-builder`), `Next.js 16.x`, `React 19.3.x`, and Tailwind CSS v4 (`@import "tailwindcss";`, zero `.scss`).
- [ ] **T005** `[OPS]` Configure `apps/web/next.config.ts` (`output: 'standalone'`, `cacheMaxMemorySize: 0`), multi-stage `apps/web/Dockerfile` (`pnpm install --frozen-lockfile`), and `apps/web/entrypoint.sh` executing `pnpm payload migrate` prior to `node server.js` + Expand/Contract `down()` rollback verification script (`NFR-009`).
- [ ] **T006** `[OPS]` `[P]` Create GitHub Actions CI pipeline (`.github/workflows/ci.yml`) enforcing `pnpm install --frozen-lockfile`, `pnpm audit --audit-level=high`, automated npm license allowlist (`scripts/check-licenses.mjs`, blocking AGPL/GPL npm packages), `typecheck`, `lint`, Vitest, and Playwright jobs (`NFR-007`).

### Phase 2: Canonical Data Model, PostGIS Indexes & Multi-Tenancy (Week 1)
- [ ] **T007** `[BE]` Create `packages/core-types` with canonical enums (`MarketRegion`, `TenantProfile`, `PropertyStatus`, `TitleDeedStatus`, `OwnershipQuotaType`, `CommissionPayer`, `FrameCondition`), numeric `commissionRatePercent`, Zod schemas, and immutable `ConsentArtifact` types.
- [ ] **T008** `[BE]` `[P]` Create `packages/profile-engine` implementing `ProfilePolicy` definitions (`urban_agency`, `luxury`, `solo_agent`), allowed Page Builder blocks matrix, filter caps, and config-level violation validator (`FR-002`).
- [ ] **T009** `[DB]` Configure `@payloadcms/db-postgres` (`idType: 'uuid'`, `extensions: ['postgis']`, `blocksAsJSON: true`, `push: false`) + `apps/web/src/lib/db-indexes.ts` (`afterSchemaInit`/`extendTable` composite B-Tree + PostGIS `GiST` + unique external upsert + expiry scan indexes) (`NFR-004`).
- [ ] **T010** `[DB]` `[P]` Implement `tenants` collection (`apps/web/src/collections/Tenants.ts`) with `domains[]`, `profile`, `demoMode`, `marketRegion`, currency/unit/room-count settings, `brandTokens`, `legalConfig` (`autoExpireDays: { sale, rent }`), `compliancePackConfig`, `messengersConfig`, and super-admin-only `crmConfig` (`FR-001`–`FR-004`).
- [ ] **T011** `[DB]` `[P]` Implement `media` collection (`apps/web/src/collections/Media.ts`) wired to `@payloadcms/storage-s3` (Cloudflare R2) with mandatory `alt`, `sharp` AVIF/WebP sizes (`640w`, `828w`, `1920w`, `1200x630`), and `pdfTextLayerVerified` (`NFR-001`, `NFR-006`).
- [ ] **T012** `[DB]` `[P]` Implement `locations` (with `@payloadcms/plugin-nested-docs` + `boundaryPolygon`) and `developments` collections (`apps/web/src/collections/Locations.ts`, `Developments.ts`).
- [ ] **T013** `[DB]` `[P]` Implement `agents` collection (`apps/web/src/collections/Agents.ts`) including `verifiedLicenseId`, `dldRegisteredPhone`, messenger handles, `sameAs[]`, and `beforeChange` hook capping active agents to `1` in `solo_agent` mode (`FR-002`).
- [ ] **T014** `[DB]` Implement `properties` collection (`apps/web/src/collections/Properties.ts`) with `versions: { drafts: true }`, top-level filterable SQL columns (RESO DD 2.0 + `location` SRID 4326), `trustAndCadastre` (nullable `autoExpireDays` override), `complianceMeta`, `commissionAndRelocation` (incl. numeric `commissionRatePercent`), and server-side Access Control (`visibility === 'private_client'` gated on `ndaApproved === true`) (`P1-1`, `P1-2`, `P2-1`).
- [ ] **T015** `[DB]` `[P]` Implement `leads` (append-only, immutable `consentArtifact` guard in `beforeChange`) and `private-clients` (auth-enabled, admin-only `ndaApproved`, saved searches, favorites, `smsOptOut`) collections (`FR-018`, `P2-1`).
- [ ] **T016** `[DB]` `[P]` Implement `testimonials` (no self-authored `AggregateRating`) and `pages` (Lexical + `blocksAsJSON: true` with `ProfilePolicy.allowedPageBlocks` validation + unique `dbName` discipline) collections (`FR-002`).
- [ ] **T017** `[BE]` Wire `@payloadcms/plugin-multi-tenant` (`useBaseFilter: true`, `useTenantAccess: true`), `@payloadcms/plugin-seo`, `@payloadcms/plugin-redirects`, localization (`en`, `ru`, `ar`, `el`, `es`, `hy`, `tr`, `ka`), and all 10 collections into `apps/web/src/payload.config.ts`; generate initial Drizzle SQL migration with verified `down()` handler (`apps/web/src/migrations/`).
- [ ] **T018** `[BE]` Implement `apps/web/src/lib/tenant-resolver.ts`, `apps/web/src/middleware.ts` (Host → tenant lookup + signed `re_demo_tenant` cookie ONLY when `DEMO_MODE=true && tenant.demoMode`), and `GET /api/health` (PostGIS + Redis probe).

### Phase 3: Declarative 6-Country Wave 1 Strategy Registry (`packages/country-packs`) (Week 2)
- [ ] **T019** `[BE]` Create `packages/country-packs/src/types.ts` and shared universal compliance guards (Fair Housing / prohibited nominee / abolished Golden Visa text validator, HTTPS registry URL check) (`FR-009`).
- [ ] **T020** `[BE]` `[P]` Implement **UAE (Dubai)** pack (`packages/country-packs/src/uae/`): DLD/Trakheesi/Madmoun QR/ORN/BRN `validatePublish`, Circular 02-2026 `inboundEnquiryVerified` check, DLD `4%` + Trustee + `0.25%` Mortgage Reg `+ AED 290` admin fee Closing Cost calculator + Vitest golden-file tests (`FR-010`, `FR-027`).
- [ ] **T021** `[BE]` `[P]` Implement **Cyprus (`CY`)** pack (`packages/country-packs/src/cy/`): `Law 71(I)/2010` `cyprusLicenseNo`, Title Deed status & ref blocker, Cyprus DLS link, `5%`/`19%` VAT vs progressive Transfer Fee & Stamp Duty calculator + golden-file tests (`FR-011`, `FR-027`).
- [ ] **T022** `[BE]` `[P]` Implement **Spain (`ES`)** pack (`packages/country-packs/src/es/`): `RDL 29/2026` tenant rental fee hard-blocker (`validateAlways`), regional `VUT`/`HUT`/`VFT` STR code + `CEE` rating + ban on annulled `NRUA`/Golden Visa, regional `ITP` (`6–10%`) / `10% IVA + AJD` calculator + golden-file tests (`FR-012`, `FR-027`).
- [ ] **T023** `[BE]` `[P]` Implement **Armenia (`AM`)** pack (`packages/country-packs/src/am/`): `e-cadastre.am` verification link, `armeniaCertNo` badge, `post_soviet_total_rooms` default, AMD/USD dual-currency display, Cadastre & Notary Closing Cost calculator + golden-file tests (`FR-013a`, `FR-027`).
- [ ] **T024** `[BE]` `[P]` Implement **Turkey (`TR`)** pack (`packages/country-packs/src/tr/`): EİDS (`trTasinmazNo`, `trEidsVerified`, expiry check), `yetkiBelgesiNo`, numeric `commissionRatePercent <= 4.0` sale cap check, Tapu/İskan disclosure, `4%` Tapu Harcı + Döner Sermaye + `Güvenli Ödeme` & `closed_district`/Ikamet disclaimers, KVKK consent gate flag + golden-file tests (`FR-013`, `FR-027`).
- [ ] **T025** `[BE]` `[P]` Implement **Georgia (`GE`)** pack (`packages/country-packs/src/ge/`): `napr.gov.ge` extract verification link, `non_agricultural_verified` guard for foreign land/houses, `frameCondition` (black/white/green/turnkey), USD/GEL dual-currency display, `0%` transfer tax + NAPR `150–200 GEL` + notary/translation calculator + golden-file tests (`FR-013b`, `FR-027`).
- [ ] **T026** `[BE]` Build `packages/country-packs/src/registry.ts` (including Wave 2 placeholder registration points) and connect `properties.beforeChange` hook in `apps/web/src/collections/Properties.ts` to enforce `validateAlways` + `validatePublish` (`FR-009`–`FR-013b`).

### Phase 4: Strict 3-Profile RSC Frontend, Demo Switcher & PostGIS MapLibre Split View (Week 3)
- [ ] **T027** `[BE]` Implement `GET /api/catalog/search` (`apps/web/src/app/api/catalog/search/route.ts`) executing PostGIS `bbox` & `ST_Within` polygon SQL queries with composite index filtering, 6-decimal GeoJSON pin stripping, and NDA VOW isolation (`FR-005`, `FR-006`, `NFR-004`).
- [ ] **T028** `[FE]` `[P]` Build design token CSS system (`apps/web/src/styles/tokens.css`, plain CSS + Tailwind v4, explicit aspect ratios, `next/font` with `size-adjust`, WCAG `>= 4.5:1` contrast) and locale/unit/currency formatters (`m²` ↔ `sq ft`, `bedrooms` vs `post_soviet_total_rooms`, bilingual fallback banner) (`FR-003`, `FR-004`, `FR-029`, `NFR-003`, `NFR-006`).
- [ ] **T029** `[FE]` `[P]` Build lazy-loaded `MapLibre GL JS` + `Protomaps PMTiles` + `Supercluster` component (`apps/web/src/components/map/CatalogMap.tsx` via `next/dynamic({ ssr: false })`) with viewport `bbox` refresh, price pins, and `Draw on Map` polygon tool (`FR-006`, `NFR-002`).
- [ ] **T030** `[FE]` `[P]` Build Profile 1 (`urban_agency`), Profile 2 (`luxury`), and Profile 3 (`solo_agent`) Hero, Homepage, and Catalog components (`apps/web/src/components/profiles/{urban-agency,luxury,solo-agent}/`) strictly enforcing horizontal top filter bar (zero vertical sidebars/modals), eager LCP hero `<img>` (`fetchpriority="high"`), and zero mobile video autoplay (`FR-002`, `FR-007`, `NFR-001`, `NFR-002`).
- [ ] **T031** `[FE]` Build `apps/web/src/app/(frontend)/[locale]/layout.tsx`, `page.tsx`, and isolated `DemoProfileSwitcher` (`apps/web/src/components/demo/DemoProfileSwitcher.tsx`, rendered ONLY when `demoMode === true` to swap `urban_agency` ↔ `luxury` and Wave 1 country demos without mixing components) (`FR-002`).
- [ ] **T032** `[FE]` Build canonical faceted catalog route `apps/web/src/app/(frontend)/[locale]/[tx]/[[...slug]]/page.tsx` with clean indexable paths, `#hash` dynamic filter state, and honest server-side `notFound()` (HTTP `404`) on empty/invalid facets (`FR-030`, `FR-031`).
- [ ] **T033** `[FE]` Build profile-gated PDP (`apps/web/src/app/(frontend)/[locale]/property/[slug]/page.tsx`) + reusable PDP modules (`apps/web/src/components/pdp/`): Gallery, `Floor Plans` tab, click-to-load Video & Matterport (`play=0&wh=0`) facade, 1-click Registry Verification + Freshness badge, CountryPack All-in Closing Cost calculator, public license/Madmoun QR disclosures, and safe-payment checklist (`FR-008`, `FR-026`, `FR-027`, `FR-028`).
- [ ] **T034** `[FE]` `[P]` Build secondary routes: `/developments/[slug]`, `/neighborhoods/[slug]`, `/agents/[[...slug]]`, and NDA-gated `/private-exclusives` (VOW login, NDA request, favorites & saved searches for `luxury`) (`P2-1`).

### Phase 5: Zero-Lead-Drop Capture, Telegram/WhatsApp Funnel & CRM Outbox (Week 4)
- [ ] **T035** `[BE]` `[P]` Build `packages/crm-adapters` implementing `Bitrix24` (`crm.lead.add`), `Kommo` (`REST v4`), `Follow Up Boss` (`POST /v1/events` + `X-System`/`X-System-Key` + HMAC-SHA256 verifier), and `Generic Signed Webhook` (`FR-022`).
- [ ] **T036** `[SEC]` `[P]` Build `apps/web/src/lib/turnstile.ts` (server-side Turnstile verifier) and `apps/web/src/lib/rate-limit.ts` (Redis sliding window limiter) (`FR-018`).
- [ ] **T037** `[BE]` Implement `submitLeadAction` (`apps/web/src/actions/submit-lead.ts`) with Zod validation, honeypot, rate limiter, Turnstile verification, server-computed `exactDisclosureTextHash`, PII-redacted structured logging, and transactional Postgres insert into `leads` (`inboundEnquiryVerified: true`) (`FR-018`, `NFR-005`).
- [ ] **T038** `[BE]` Implement `POST /api/leads/messenger-click` and `POST /api/webhooks/telegram/[tenantSlug]` (corporate bot `/start prop_<id>_utm_<src>`, `X-Telegram-Bot-Api-Secret-Token` auth, strict anti-phishing static filter banning external payment/deposit links) (`FR-019`, `FR-020`).
- [ ] **T039** `[SEC]` Implement `POST /api/webhooks/fub` (HMAC-SHA256 `FUB-Signature` check, `<10s` `200 OK`, global `STOP` opt-out suppression) (`FR-017`, `FR-022`).
- [ ] **T040** `[BE]` Implement `payload-jobs` worker `apps/web/src/jobs/crm-outbox.ts` (`queue: 'crm-outbox'`, `enableConcurrencyControl: true`, exponential backoff retries, `>30m` operator failure alert), create centralized `apps/web/src/jobs/index.ts`, wire `leads.afterChange`, and register jobs in `apps/web/src/payload.config.ts` (`FR-021`, `NFR-005`).
- [ ] **T041** `[FE]` Build Turnstile-protected Lead Forms (`Schedule a Tour`, `Private Consultation`, `Valuation`) and Corporate Telegram/WhatsApp/Viber CTAs (`apps/web/src/components/lead/`) with GA4 + CallRail DNI event hooks gated by consent (`FR-018`, `FR-019`, `FR-034`).

### Phase 6: Feed Adapters, Auto-Expiry, Faceted SEO, JSON-LD, Redis HA & Observability (Week 5)
- [ ] **T042** `[BE]` Build `packages/feed-adapters` with `atomic-store.ts` (XSD/JSON Schema validator + atomic R2/Redis pointer swap + failure alert) and Wave 1 adapters: `bayut`, `propertyfinder`, `kyero-v3.9.1`, `idealista-json`, and `generic-regional` (AM/GE/TR) + XML/JSON snapshot tests (`FR-023`, `FR-024`).
- [ ] **T043** `[BE]` Implement `GET /api/feeds/[tenantSlug]/[format]/route.ts`, scheduled `feed-ingest` job (idempotent upsert on `(tenant_id, external_source, external_id)` + 24h stale archival), `feed-publish` job, and daily `listing-expiry` job (`property ?? tenant ?? countryPack` precedence), registering jobs in `apps/web/src/jobs/index.ts` strictly after `T040` (`FR-023`, `FR-024`, `FR-025`).
- [ ] **T044** `[SEO]` `[P]` Build server-rendered JSON-LD graph components (`apps/web/src/components/seo/JsonLd.tsx`: `RealEstateAgent` with GBP-consistent `@id`/NAP, `Person`, `BreadcrumbList`, `RealEstateListing` -> `Residence` + `Offer` ISO 4217 synced to live status; zero `AggregateRating`/`FAQPage`) + dynamic `sitemap.xml` & `robots.txt` (`FR-030`, `FR-032`).
- [ ] **T045** `[OPS]` Configure Redis distributed Next.js caching (`apps/web/cache-handler.mjs` using `@neshca/cache-handler`, `cacheMaxMemorySize: 0`) and wire `properties`/`pages`/`locations` `afterChange` hooks to trigger distributed `revalidateTag()` & `revalidatePath()` (`FR-033`, `NFR-008`).
- [ ] **T057** `[OPS]` `[P]` Implement centralized `pino` structured JSON logger with mandatory PII/secret redact paths (`apps/web/src/lib/logger.ts`), Next.js `instrumentation.ts` OpenTelemetry tracer, internal Prometheus `/metrics` exporter, and WAL archiving alert rules enforcing `RTO <= 30 min` / `RPO <= 15 min` (`FR-034`, `FR-035`, `NFR-009`).

### Phase 7: Privacy/GDPR, Zero Lock-In Export, Seed Data & Production IaC (Week 6 Start)
- [ ] **T046** `[SEC]` `[P]` Implement `POST /api/admin/gdpr-dsr` (PII export & erasure keeping anonymized legal `consentArtifact` hashes) and frontend GDPR/CPRA/KVKK Consent Gate component (`FR-034`).
- [ ] **T047** `[OPS]` `[P]` Implement Zero Lock-in tenant export CLI (`scripts/export-tenant.ts` exporting tenant PostgreSQL slice, R2 media bucket prefix, and standalone config manifest) (`FR-036`).
- [ ] **T048** `[DB]` `[P]` Build `scripts/seed-demo.ts` seeding realistic Wave 1 demo tenants across all 6 countries (`UAE`, `CY`, `ES`, `AM`, `TR`, `GE`) with `urban_agency` & `luxury` demo profiles (`10+` verified listings per demo with coordinates, floor plans, cadastre links, and localized RU/EN/local copy).
- [ ] **T049** `[OPS]` `[P]` Create deployment IaC packages: `infra/docker/docker-compose.staging.yml` (`CX33` `$30/mo` + Caddy TLS), `infra/docker/docker-compose.standalone.yml` (Contour B turnkey), `infra/coolify/template.json`, and `infra/terraform/hetzner/` (`Tier A $199/mo`, `Tier B HA $356/mo`, `Tier C HA $686/mo` + WAL PITR backup module) (`NFR-009`, `NFR-010`, `P2-2`).

### Phase 8: Full Verification Suite & Release Gates (Week 6)
- [ ] **T050** `[SEC]` `[P]` Write Vitest security & reliability integration suite (`tests/integration/multi-tenant-vow.test.ts`, `crm-outbox-outage.test.ts`, `feed-atomic-rollback.test.ts`, `pii-log-redaction.test.ts`) verifying tenant isolation, `0` rows for `private_client` without `ndaApproved`, `0` lost leads during 6h CRM outage, malformed XML rollback, and `0` PII leaked in logs (`NFR-005`, `FR-034`).
- [ ] **T051** `[PERF]` `[P]` Write PostGIS 100,000-row benchmark (`scripts/benchmark-postgis.ts`) validating `p95 <= 80ms` on `bbox` + 5 composite filters (`NFR-004`).
- [ ] **T052** `[E2E]` `[P]` Write Playwright E2E regression guard for PR `#19332` / Issue `#16729` (`tests/e2e/point-versioning.spec.ts`): create published listing with PostGIS `point`, update coordinates, save draft version, verify DB & UI (`NFR-007`).
- [ ] **T053** `[E2E]` `[P]` Write Playwright E2E suite (`tests/e2e/profiles-and-compliance.spec.ts`) covering all 3 profiles, `DemoProfileSwitcher` (`urban_agency` ↔ `luxury` + 6 countries), honest HTTP `404` on empty facets, and multi-replica Redis `< 2s` cache invalidation smoke test (`NFR-008`).
- [ ] **T054** `[E2E]` `[P]` Write Playwright WCAG 2.1 AA accessibility suite (`tests/e2e/a11y.spec.ts` using `@axe-core/playwright`) asserting `0` critical/serious violations across Homepage, Split View Catalog, PDP, Forms, and VOW vault (`NFR-006`).
- [ ] **T055** `[PERF]` Configure Lighthouse Mobile CI (`lighthouserc.json`) enforcing `LCP <= 2.2s`, `CLS <= 0.05`, `INP <= 150ms`, initial JS `< 180 KB` gzip, and zero mobile video autoplay (`NFR-001`, `NFR-002`, `NFR-003`).
- [ ] **T056** `[OPS]` Run full Stage 1 release gate (`pnpm audit`, license check, `migrate`/`migrate:down` rollback test, `typecheck`, `lint`, `test:unit`, `test:integration`, `test:e2e`, `test:lighthouse`), deploy seeded 6-country demo to `$30/mo` `CX33` staging node, and verify `scripts/export-tenant.ts` restore drill (`NFR-007`, `NFR-009`, `NFR-010`).

---

## 3. Dependency Graph

Strict single-hop syntax (`→` unlocks, `+` join barrier; zero chained arrows per line, acyclic DAG validated):

```text
T001 → T002
T001 → T003
T001 → T004
T001 → T006
T001 → T007
T004 → T005
T007 → T008
T004 + T007 → T009
T007 + T008 → T010
T004 + T007 → T011
T007 + T011 → T012
T008 + T011 + T012 → T013
T009 + T011 + T012 + T013 → T014
T007 + T014 → T015
T008 + T011 → T016
T010 + T011 + T012 + T013 + T014 + T015 + T016 → T017
T017 → T018
T007 → T019
T019 → T020
T019 → T021
T019 → T022
T019 → T023
T019 → T024
T019 → T025
T014 + T020 + T021 + T022 + T023 + T024 + T025 → T026
T017 + T018 → T027
T004 + T008 → T028
T027 + T028 → T029
T028 + T029 → T030
T018 + T030 → T031
T027 + T031 → T032
T026 + T031 → T033
T015 + T031 → T034
T007 → T035
T004 + T018 → T036
T015 + T036 + T057 → T037
T015 + T018 → T038
T015 + T035 → T039
T015 + T017 + T035 + T057 → T040
T033 + T037 + T038 → T041
T007 + T026 → T042
T014 + T017 + T040 + T042 → T043
T032 + T033 → T044
T005 + T017 → T045
T004 + T005 → T057
T015 + T031 + T057 → T046
T017 → T047
T026 + T031 → T048
T005 + T045 + T057 → T049
T027 + T040 + T043 + T046 + T057 → T050
T027 → T051
T017 + T033 → T052
T031 + T032 + T045 + T048 → T053
T032 + T033 + T034 + T041 → T054
T033 + T044 + T048 → T055
T047 + T049 + T050 + T051 + T052 + T053 + T054 + T055 → T056
```

**Critical Path (13 sequential hops)**: `T001`, `T004`, `T009`, `T014`, `T017`, `T018`, `T027`, `T029`, `T030`, `T031`, `T033`, `T041`, `T054`, `T056`. All 6 Country Packs (`T020`–`T025`) run in parallel off the critical path.

---

## 4. Parallel Lanes & Agent Summary

### Parallel Execution Lanes
| Lane | Canonical Agent(s) | Tasks | Unlocks After |
| :--- | :--- | :--- | :--- |
| **Lane 1 — Bootstrap & Ops** | `[SETUP]`, `[OPS]` | `T001`, `T003`, `T004`, `T005`, `T006`, `T045`, `T047`, `T049`, `T057`, `T056` | Start |
| **Lane 2 — Data & PostGIS** | `[DB]` | `T009`, `T010`–`T016`, `T048` | `T004` + `T007` |
| **Lane 3 — Core APIs, Country Packs & Feeds** | `[BE]` | `T007`, `T008`, `T017`–`T027`, `T035`, `T037`, `T038`, `T040`, `T042`, `T043` | `T001` |
| **Lane 4 — 3-Profile RSC Frontend & SEO** | `[FE]`, `[SEO]` | `T028`–`T034`, `T041`, `T044` | `T008` / `T018` |
| **Lane 5 — Security & Privacy** | `[SEC]` | `T002`, `T036`, `T039`, `T046`, `T050` | `T001` / `T015` |
| **Lane 6 — Performance & E2E QA** | `[PERF]`, `[E2E]` | `T051`, `T052`, `T053`, `T054`, `T055` | Phase 5–6 complete |

### Agent Summary & Dispatch Plan
| Agent | Task Count | Owned Scope | Input Context | Verification Gate |
| :--- | :---: | :--- | :--- | :--- |
| **`[SETUP]`** | `2` (`T001`, `T004`) | Workspace config, pinned Payload `>=3.95.0` + Next 16 bootstrap | `plan.md`, `research.md` | `pnpm typecheck`, zero `plugin-form-builder` |
| **`[DB]`** | `9` (`T009`–`T016`, `T048`) | PostGIS config, composite/GiST indexes, 10 collections, demo seed | `data-model.md`, `spec.md` §4 | Drizzle `migrate` + `down()` rollback, `spatial_ref_sys` intact |
| **`[BE]`** | `19` (`T007`, `T008`, `T017`–`T027`, `T035`, `T037`, `T038`, `T040`, `T042`, `T043`) | Core types, ProfileEngine, 6 Country Packs, PostGIS search API, Lead Action, Telegram bot, CRM & Feed adapters, Jobs | `contracts/*`, `data-model.md`, `spec.md` §5 | 100% Vitest golden-file pass across all 6 countries + XML snapshots |
| **`[FE]`** | `8` (`T028`–`T034`, `T041`) | Tailwind v4 tokens, MapLibre/PMTiles, 3 strict profiles, Demo Switcher, Catalog, PDP, VOW, Lead UI | `spec.md` §3, `contracts/api-and-server-actions.md` | Profile mix-rejection checks, zero vertical sidebars/modals |
| **`[SEO]`** | `1` (`T044`) | SSR JSON-LD graph (`RealEstateAgent`, `Person`, `BreadcrumbList`, `RealEstateListing`), sitemap, robots | `spec.md` §5.7 | Non-JS `GPTBot` HTML parse, zero `AggregateRating` |
| **`[OPS]`** | `8` (`T003`, `T005`, `T006`, `T045`, `T047`, `T049`, `T056`, `T057`) | Dockerfiles, CI (`--frozen-lockfile`, licenses, `audit`), Redis HA cache, `pino`/OTel/metrics, WAL DR, Zero Lock-in CLI, IaC | `plan.md`, `business-plan.md`, `quickstart.md` | Container cold-start, `RTO<=30m`/`RPO<=15m`, `export-tenant` drill |
| **`[SEC]`** | `5` (`T002`, `T036`, `T039`, `T046`, `T050`) | Secret hygiene, Turnstile/rate-limit, FUB HMAC webhook, GDPR DSR, security & PII-redaction integration tests | `spec.md` §5.8, `qa/test-cases.md` | `0` cross-tenant/VOW leaks, `0` PII in logs, `0` lost leads |
| **`[PERF]`** | `2` (`T051`, `T055`) | PostGIS 100k benchmark, Lighthouse Mobile CI | `spec.md` §6 | `p95 <= 80ms`, `LCP <= 2.2s`, `INP <= 150ms`, `JS < 180 KB` |
| **`[E2E]`** | `3` (`T052`, `T053`, `T054`) | PR `#19332` `point` versioning E2E, 3-profile + Redis `<2s` E2E, WCAG 2.1 AA `axe-core` | `qa/test-cases.md`, `qa/regression-suite.md` | `0` critical/serious axe violations, all E2E green |

---

## 5. Commercial Rollout Checkpoints Inside Stage 1

1. **Checkpoint A — Sales-Ready Demo Milestone (End of Week 3–4, `T001`–`T033`, `T037`–`T041`, `T048`, `T049` staging, `T057`)**: Deploy seeded 6-country `urban_agency` ↔ `luxury` switcher demo on `$30/mo` `CX33` staging node to run 60-second Loom outreach and validate the `$1,000` Stop-Loss Gate (`>= 2` paid pilots or `>= 5` `$799` pre-orders) in parallel with Weeks 5–6 engineering.
2. **Checkpoint B — Full Stage 1 Production Release (End of Week 6, `T001`–`T057`)**: Complete HA Redis cache, atomic XML/JSON feeds, GDPR DSR, Zero Lock-in CLI, Contour B Coolify/Terraform kit, and full NFR/WCAG/CVE sign-off.
