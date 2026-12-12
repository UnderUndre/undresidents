# Implementation Plan: `real-estate-payload-core` (Stage 1 — 6-Week Full Multi-Tenant MVP)

- **Branch / Slug**: `002-real-estate-payload-core`
- **Specification**: `specs/002-real-estate-payload-core/spec.md` (v2.1 — Clarified)
- **Business Plan**: `specs/002-real-estate-payload-core/business-plan.md` (v1.0)
- **Research**: `specs/002-real-estate-payload-core/research.md`
- **Date**: 2026-12-11

---

## 1. Technical Context

| Dimension | Selection |
| :--- | :--- |
| **Runtime & Package Manager** | `Node.js 24 LTS (>= 24.22.3)`, `pnpm 10.x` workspaces, `TypeScript 5.9+` (strict, zero `as any`) |
| **Core CMS & Web Framework** | `Payload CMS >= 3.95.0` (all `@payloadcms/*` version-pinned), `Next.js 16.x` (App Router, RSC, `output: 'standalone'`), `React 19.3.x` |
| **Styling & Design System** | Tailwind CSS v4 (`@import "tailwindcss";`, plain CSS tokens, zero `.scss`), WCAG 2.1 AA native semantics |
| **Database & Spatial Engine** | `PostgreSQL 16+` + `PostGIS` (`ghcr.io/payloadcms/postgis-vector:latest`), `@payloadcms/db-postgres` (`idType: 'uuid'`, `extensions: ['postgis']`, `blocksAsJSON: true`, `push: false`) |
| **Media & Vector Tiles** | `Cloudflare R2` (`@payloadcms/storage-s3`, `sharp` AVIF/WebP `640w/828w/1920w/1200x630`), `MapLibre GL JS` + `Protomaps PMTiles` + `Supercluster` |
| **Distributed Cache & Jobs** | `Redis 7` (`@neshca/cache-handler`, `cacheMaxMemorySize: 0`), native `payload-jobs` (`crm-outbox`, `feed-ingest`, `feed-publish`, `listing-expiry`) |
| **Lead Capture & Anti-Abuse** | Next.js Server Actions + `Zod` + `Cloudflare Turnstile` + Redis sliding-window rate limiter + honeypot (NO `@payloadcms/plugin-form-builder`) |
| **Wave 1 Active Country Packs** | 6 declarative packs via Strategy Pattern: `UAE`, `CY`, `ES`, `AM`, `TR`, `GE` |
| **Wave 1 Feed & CRM Adapters** | Feeds: `bayut`, `propertyfinder`, `kyero-v3.9.1`, `idealista-json`, `generic-regional`; CRM: `bitrix24`, `kommo`, `fub`, `generic-webhook` + Telegram/WhatsApp corporate bot funnel |
| **Testing & Quality Gates** | `Vitest` (unit + 6 country golden files + PostGIS spatial integration), `Playwright` (E2E + PR `#19332` `point` versioning guard + `@axe-core/playwright` WCAG 2.1 AA), Lighthouse CI (Mobile `LCP <= 2.2s`, `JS < 180 KB`), `pnpm install --frozen-lockfile`, `pnpm audit` (`0` critical/high), `pnpm licenses list` (zero AGPL/GPL npm packages) |
| **Observability & DR** | Structured JSON logging (`pino` with mandatory PII/secret redact paths), OpenTelemetry traces, internal Prometheus `/metrics`, PostgreSQL WAL archiving + daily PITR (`RTO <= 30 min`, `RPO <= 15 min`), 4-phase Expand/Contract migrations + `down()` rollback CI check |
| **Infrastructure & IaC** | Docker multi-stage standalone + Drizzle startup entrypoint, `docker-compose.staging.yml` (`CX33` `$30/mo`), `docker-compose.standalone.yml` (Contour B), `infra/terraform/hetzner` (Tier A/B/C), `infra/coolify/`, `scripts/export-tenant.ts` |

---

## 2. Constitution & Commercial Gate Check

### Pre-Design & Post-Design Gate Evaluation

| Gate | Requirement | Status | Verification |
| :--- | :--- | :--- | :--- |
| **G1 — Commercial & Stop-Loss Alignment** | Supports Contour A (`$2,500 + $299/mo` or `$5,490/yr` SWIFT) & Contour B (`$499/$799/$1,499` standalone); demo runs on `$30/mo` `CX33` within `$1,000` Stop-Loss. | **PASS** | `infra/docker/docker-compose.staging.yml` + `docker-compose.standalone.yml` |
| **G2 — Security & CVE Baseline** | `payload >= 3.95.0`, no `plugin-form-builder`, no `NEXT_PUBLIC_*` secrets, server-side Access Control on `private-clients` (`ndaApproved === true`), Telegram anti-phishing rule. | **PASS** | `pnpm audit`, Zod schema checks, Playwright auth/VOW tests |
| **G3 — PostGIS & Migration Safety** | `push: false` in prod, migrations run in container entrypoint (never `pnpm build`), `GiST` + composite B-Tree indexes, PR `#19332` `point` versioning regression test. | **PASS** | `entrypoint.sh`, `extendTable`, `tests/e2e/point-versioning.spec.ts` |
| **G4 — Strict Profile Discipline + Demo Switcher** | Single profile enforced per prod tenant (`urban_agency` \| `luxury` \| `solo_agent`); isolated Demo Profile Switcher (`urban_agency` ↔ `luxury`) active ONLY when `demoMode: true`. | **PASS** | `packages/profile-engine/validator.ts` + RSC layout guards |
| **G5 — 6-Country Strategy Isolation** | Zero cross-country `if/else` leaks in core collections or shared UI; each of `UAE`, `CY`, `ES`, `AM`, `TR`, `GE` lives in its own module with golden-file tests. | **PASS** | `packages/country-packs/{uae,cy,es,am,tr,ge}` + Vitest matrix |
| **G6 — Performance & Accessibility NFRs** | `LCP <= 2.2s`, `INP <= 150ms`, initial JS `< 180 KB` gzip, `CLS <= 0.05`, PostGIS `p95 <= 80ms @ 100k`, WCAG 2.1 AA (`0` critical/serious axe violations), zero overlay widgets. | **PASS** | Lighthouse CI + k6/Vitest PostGIS benchmark + `@axe-core/playwright` |
| **G7 — Zero Lock-In & Bus-Factor Handover** | Complete tenant export CLI (`Postgres slice + R2 media + config`) and IaC/runbooks documented from Day 1. | **PASS** | `scripts/export-tenant.ts` + `quickstart.md` |

---

## 3. Target Repository Architecture (pnpm Monorepo)

```text
real-estate-payload-core/
├── apps/
│   └── web/                                   # Payload CMS >=3.95.0 + Next.js 16 standalone app
│       ├── src/
│       │   ├── app/
│       │   │   ├── (payload)/                 # Payload Admin UI & /api/* REST/GraphQL
│       │   │   ├── (frontend)/
│       │   │   │   ├── [locale]/
│       │   │   │   │   ├── layout.tsx         # Tenant resolver, profile token provider, consent gate, Demo Switcher
│       │   │   │   │   ├── page.tsx           # Profile-gated homepage (urban_agency / luxury / solo_agent)
│       │   │   │   │   ├── [tx]/[[...slug]]/  # Canonical faceted catalog (/buy/[city]/[neighborhood]/[type]) + honest 404
│       │   │   │   │   ├── property/[slug]/   # Profile-gated PDP + Floor Plans + Closing Cost + Cadastre + JSON-LD
│       │   │   │   │   ├── developments/[slug]/
│       │   │   │   │   ├── neighborhoods/[slug]/
│       │   │   │   │   ├── agents/[[...slug]]/
│       │   │   │   │   └── private-exclusives/ # NDA-gated VOW portal (luxury)
│       │   │   ├── api/
│       │   │   │   ├── catalog/search/route.ts       # PostGIS bbox/ST_Within + 6-dec pin endpoint
│       │   │   │   ├── feeds/[tenantSlug]/[format]/route.ts  # Atomic XML/JSON outbound feeds
│       │   │   │   ├── webhooks/telegram/[tenantSlug]/route.ts
│       │   │   │   ├── webhooks/fub/route.ts         # HMAC-SHA256 FUB webhook (<10s 2xx)
│       │   │   │   ├── leads/messenger-click/route.ts
│       │   │   │   ├── admin/gdpr-dsr/route.ts
│       │   │   │   └── health/route.ts
│       │   ├── collections/                   # 10 MVP Payload collections + hooks + access control
│       │   ├── blocks/                        # Profile-scoped Page Builder blocks (unique dbName)
│       │   ├── actions/                       # submitLeadAction, privateAccessAction, savedSearchAction
│       │   ├── jobs/                          # crm-outbox, feed-ingest, feed-publish, listing-expiry
│       │   ├── components/
│       │   │   ├── profiles/
│       │   │   │   ├── urban-agency/          # Split View, horizontal filter bar, tour booking
│       │   │   │   ├── luxury/                # Full-bleed hero, 2-col editorial, currency/unit switch, NDA vault
│       │   │   │   └── solo-agent/            # Portrait hero, direct call/messenger bar, sold archive
│       │   │   ├── map/                       # Dynamic MapLibre GL JS + PMTiles + Supercluster + Draw polygon
│       │   │   ├── pdp/                       # Gallery, Floor Plans, Matterport click-facade, Closing Cost, Cadastre badge
│       │   │   ├── lead/                      # Turnstile form, Corporate Telegram/WhatsApp CTAs, Consent Gate
│       │   │   ├── demo/                      # DemoProfileSwitcher (rendered ONLY when demoMode === true)
│       │   │   └── seo/                       # Server-rendered JSON-LD graph builders
│       │   ├── lib/
│       │   │   ├── tenant-resolver.ts         # Hostname + Demo cookie/query resolver
│       │   │   ├── cache-handler.ts           # @neshca/cache-handler Redis wrapper
│       │   │   ├── rate-limit.ts              # Redis sliding-window limiter
│       │   │   ├── turnstile.ts               # Server-side Cloudflare Turnstile verifier
│       │   │   └── db-indexes.ts              # afterSchemaInit / extendTable B-Tree & PostGIS GiST
│       │   ├── migrations/                    # Drizzle SQL migrations (checked into Git)
│       │   └── payload.config.ts
│       ├── cache-handler.mjs                  # Next.js 16 distributed Redis cache handler entry
│       ├── next.config.ts                     # output: 'standalone', cacheMaxMemorySize: 0
│       ├── Dockerfile                         # Multi-stage build + sharp + non-root user
│       └── entrypoint.sh                      # Runs `pnpm payload migrate` before `node server.js`
├── packages/
│   ├── core-types/                            # Shared domain DTOs, enums, Zod schemas, ConsentArtifact
│   ├── profile-engine/                        # Strict 3-profile policy matrix & block/config validator
│   ├── country-packs/                         # Declarative Strategy Registry for Wave 1 (6 countries)
│   │   ├── src/
│   │   │   ├── registry.ts
│   │   │   ├── types.ts
│   │   │   ├── uae/                           # DLD/Trakheesi/Circular 02-2026 + 4% DLD calc
│   │   │   ├── cy/                            # Law 71(I)/2010 + Title Deed + VAT 5%/19% calc
│   │   │   ├── es/                            # RDL 29/2026 + VUT/HUT/VFT + ITP/IVA+AJD calc
│   │   │   ├── am/                            # E-Cadastre + Post-Soviet rooms + AMD/USD + Notary/Cadastre calc
│   │   │   ├── tr/                            # EİDS + Yetki Belgesi + Tapu 4% + Güvenli Ödeme + KVKK
│   │   │   └── ge/                            # NAPR + Non-agri guard + Shell condition + 0% transfer calc
│   ├── feed-adapters/                         # Pluggable IngestionAdapter + Atomic Outbound XML/JSON generators
│   │   └── src/
│   │       ├── atomic-store.ts                # R2/Redis atomic swap + XSD/JSON Schema gate
│   │       ├── bayut-pf/                      # UAE Bayut & Property Finder XML
│   │       ├── kyero/                         # Cyprus & Spain Kyero v3.9.1 XML
│   │       ├── idealista/                     # Spain Idealista JSON
│   │       └── generic-regional/              # Armenia, Georgia, Turkey compliant agency XML/JSON
│   └── crm-adapters/                          # Transactional outbox delivery clients
│       └── src/
│           ├── bitrix24.ts
│           ├── kommo.ts
│           ├── follow-up-boss.ts              # POST /v1/events + X-System + HMAC-SHA256 webhook verify
│           └── generic-webhook.ts             # Signed webhook (HMAC)
├── scripts/
│   ├── seed-demo.ts                           # Seeds 6 Wave 1 demo tenants + urban_agency & luxury showcase data
│   ├── export-tenant.ts                       # Zero Lock-in CLI (Postgres slice + R2 media + config bundle)
│   └── benchmark-postgis.ts                   # 100,000-row spatial & composite filter latency check (p95 <= 80ms)
├── infra/
│   ├── docker/
│   │   ├── docker-compose.dev.yml             # Local PostGIS + Redis + MinIO (R2 emulator)
│   │   ├── docker-compose.staging.yml         # Single CX33 ($30/mo) outreach demo stack + Caddy
│   │   └── docker-compose.standalone.yml      # Contour B self-hosted turnkey stack
│   ├── coolify/                               # Coolify deployment template for Contour B studios
│   └── terraform/hetzner/                     # Tier A ($199/mo), Tier B HA ($356/mo), Tier C HA ($686/mo)
└── tests/
    ├── unit/                                  # Vitest: 6 country-pack golden files, feed XML snapshots, profile validator
    ├── integration/                           # Vitest + PostGIS: spatial queries, multi-tenant isolation, CRM outbox retry
    └── e2e/                                   # Playwright: 3 profiles, Demo Switcher, point versioning guard, WCAG axe-core
```

---

## 4. Key Architectural Flows

### 4.1 Multi-Tenant Request Resolution & Demo Profile Switcher
1. Next.js Middleware (`middleware.ts`) inspects `Host` header against cached `tenants.domains[]` mapping (Redis-backed, TTL 60s).
2. If `DEMO_MODE=true` and tenant has `demoMode: true`, middleware reads optional signed cookie `re_demo_tenant` (toggled by `DemoProfileSwitcher` between seeded `demo-urban` and `demo-luxury` slugs, plus optional Wave 1 country selector across `UAE/CY/ES/AM/TR/GE`).
3. Middleware injects `x-tenant-id`, `x-tenant-profile`, and `x-market-region` headers consumed by RSC layouts and API routes. Production tenants (`demoMode: false`) ignore any switcher cookie/query param.

### 4.2 Compliance-as-a-Moat (`beforeChange` Policy Pipeline)
1. When creating/updating a `properties` document, `beforeChange` resolves `pack = getCountryPack(tenant.marketRegion)`.
2. Always runs universal guards: positive price (unless `call_for_price`), canonical `interiorAreaSqm`, mandatory `alt` on media, ban on prohibited Fair Housing / nominee / abolished Golden Visa tokens.
3. If `data.status === 'active'`, invokes `pack.validatePublish({ property: data, tenant, agent })`. Any violation throws a structured Payload `ValidationError` listing exact missing regulatory fields (e.g., `uaeTrakheesiPermit`, `trEidsVerified`, `esRegionalTouristCode`, `commissionPayer='tenant'` in ES rent).

### 4.3 Zero-Lead-Drop Capture & Telegram Corporate Bot Funnel
1. Public form submits to `submitLeadAction` (Server Action) → validates with Zod → checks honeypot + Redis rate limit + Cloudflare Turnstile token.
2. Computes `exactDisclosureTextHash` (SHA-256 of rendered legal text), constructs immutable `consentArtifact` (`inboundEnquiryVerified: true`, `originPageUrl`, `ip`, `userAgent`, `timestamp`, consent flags), and writes `leads` record transactionally to PostgreSQL.
3. `leads.afterChange` enqueues a `payload-jobs` task in `queue: 'crm-outbox'` (`enableConcurrencyControl: true`).
4. Worker dispatches to tenant's configured CRM adapter (`Bitrix24`, `Kommo`, `Follow Up Boss`, or signed webhook) with exponential backoff (`1m, 5m, 15m, 30m, 1h...`), alerting operator via Telegram/email if any lead stays unsynced `> 30 min`.
5. Messenger CTAs (`/api/leads/messenger-click` & Telegram `/start prop_<id>_utm_<src>` webhook) persist a lead event with `inboundEnquiryVerified: true` and push to `crm-outbox`, strictly blocking payment/deposit requests inside Telegram (`FR-020`).

### 4.4 Atomic Outbound XML/JSON Feed Pipeline
1. Scheduled `feed-publish` job (or admin trigger) builds XML/JSON per `(tenantId, format)` via `packages/feed-adapters`.
2. Output is validated against target XSD (XML) or JSON Schema + non-empty sanity check.
3. If valid, atomically swaps pointer key `feeds/{tenantSlug}/{format}/current` in Cloudflare R2 + updates Redis metadata/ETag.
4. If invalid, keeps previous live artifact untouched, records failure log, and notifies operator—preventing live portal inventory wipeouts.

### 4.5 Zero-Downtime Migrations, Observability & PII Log Redaction
- **4-Phase Expand/Contract Migrations (`J1`)**: All post-release schema modifications across HA Tier B/C clusters MUST follow Expand (additive nullable) → Dual-Write → Backfill & Read-Switch → Contract. Every Drizzle migration MUST include a verified `down()` handler tested in CI (`migrate` → `migrate:down` → `migrate`) with `push: false` and `spatial_ref_sys` preserved.
- **Structured Logging & PII/Secret Redaction (`L1`)**: A centralized `pino` logger (`apps/web/src/lib/logger.ts`) MUST redact `email`, `phoneE164`, `contactName`, `ip`, `userAgent`, `turnstileToken`, `FUB-Signature`, `authorization`, `cookie`, and `crmConfig.*` before log emission (GDPR / KVKK / ISO 27001).
- **Telemetry & DR Targets (`M1`)**: Next.js `instrumentation.ts` emits OpenTelemetry traces and exposes an internal-only Prometheus `/metrics` endpoint (HTTP latency, PostGIS query duration, `crm-outbox` queue depth/retries, feed swap failures). Managed cluster DR targets: **`RTO <= 30 min`** and **`RPO <= 15 min`** via continuous PostgreSQL WAL archiving to Cloudflare R2 + daily base backups.
- **Supply Chain Hygiene (`I1`)**: Production `Dockerfile` and CI MUST use `pnpm install --frozen-lockfile` and verify `pnpm licenses list` contains zero viral copyleft (`AGPL`/`GPL`) npm packages (PostgreSQL/PostGIS runs out-of-process as a standalone DB container).

---

## 5. 6-Week Delivery Schedule (Stage 1 Full Multi-Tenant MVP)

| Week | Focus | Exit Gate |
| :--- | :--- | :--- |
| **Week 1** | Monorepo setup, `Payload >= 3.95.0` + `Next.js 16` + `PostGIS` + `Redis` + `R2`, 10 collections, composite/GiST indexes, multi-tenant isolation, `entrypoint.sh` migration flow | Container starts cleanly with `push: false`; PR `#19332` `point` versioning test green |
| **Week 2** | `packages/country-packs` Strategy Registry + all **6 Wave 1 Country Packs** (`UAE`, `CY`, `ES`, `AM`, `TR`, `GE`): `beforeChange` blockers, Closing Cost calculators, registry URL builders + golden-file tests | 100% unit test coverage across all 6 country validation & tax matrices |
| **Week 3** | `packages/profile-engine` + 3 strict profile RSC frontends (`urban_agency`, `luxury`, `solo_agent`) + `DemoProfileSwitcher` (`demoMode: true`) + MapLibre/PMTiles Split View + PostGIS `bbox`/`ST_Within` API | All 3 profiles pass schema-mix rejection tests; PostGIS `p95 <= 80ms` on 100k synthetic listings |
| **Week 4** | Lead capture Server Action (Zod + Turnstile + `consentArtifact`), Telegram/WhatsApp corporate bot funnel, `crm-outbox` (`Bitrix24`, `Kommo`, `FUB`, Generic Webhook), NDA-gated `private-clients` VOW vault | 6-hour CRM outage simulation test passes with `0` lost leads; VOW returns `0` rows without `ndaApproved` |
| **Week 5** | `packages/feed-adapters` (ingestion + atomic outbound `/api/feeds/[tenantSlug]/[format]` for Bayut/PF, Kyero v3.9.1, Idealista JSON, Generic Regional), freshness auto-expiry job, canonical faceted SEO + SSR JSON-LD + `@neshca/cache-handler` | Malformed XML atomic rollback test passes; 2-replica Redis cache invalidation `< 2s`; honest HTTP 404 on empty facets |
| **Week 6** | GDPR/CPRA/KVKK consent gate & DSR endpoint, Zero Lock-in `export-tenant.ts` CLI, seeded 6-country demo dataset, Docker/Coolify/Terraform IaC, full WCAG 2.1 AA (`axe-core`) + Lighthouse Mobile + `pnpm audit` gate | Lighthouse Mobile `LCP <= 2.2s`, `JS < 180 KB`, `0` critical/serious axe violations, `0` critical/high CVEs, staging live on `$30/mo` `CX33` |
