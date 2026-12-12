# System Architecture Overview

- **Updated**: 2026-12-11
- **Active Features**:
  - [`001-real-estate-payload-core`](../001-real-estate-payload-core/plan.md) — Modular Multi-Tenant Real Estate Platform & B2B Developer Boilerplate (`Stage 1 Full 6-Week MVP`, v2.1)

---

## 1. Core Platform Stack

- **Application Engine**: `Payload CMS >= 3.95.0` + `Next.js 16.x` (App Router, RSC, `output: 'standalone'`) + `React 19.3.x` + `TypeScript 5.9+` + `Node.js 24 LTS` + `pnpm 10.x`
- **Data & Spatial Layer**: `PostgreSQL 16+` + `PostGIS` (`@payloadcms/db-postgres`, `idType: 'uuid'`, `blocksAsJSON: true`, `push: false`, composite B-Tree + `GiST` indexes)
- **Distributed Cache & Job Queue**: `Redis 7` (`@neshca/cache-handler`, `cacheMaxMemorySize: 0`) + native `payload-jobs` (`crm-outbox`, `feed-ingest`, `feed-publish`, `listing-expiry`)
- **Storage & Vector Maps**: `Cloudflare R2` (`@payloadcms/storage-s3`, zero egress) + `MapLibre GL JS` + `Protomaps PMTiles` + `Supercluster`
- **Styling & Accessibility**: Tailwind CSS v4 (plain CSS tokens, zero `.scss`), native **WCAG 2.1 AA** (zero JS overlay widgets)

---

## 2. Modular Package Boundaries

| Package / App | Responsibility | Key Invariant |
| :--- | :--- | :--- |
| `apps/web` | Payload Admin, 10 MVP Collections, Next.js RSC 3-profile frontend, Route Handlers, Server Actions, Jobs | `payload >= 3.95.0`, NO `plugin-form-builder`, server-only secrets |
| `packages/core-types` | Shared domain enums, Zod schemas, `ConsentArtifact`, DTOs | Zero runtime framework coupling |
| `packages/profile-engine` | Strict 3-profile contract (`urban_agency`, `luxury`, `solo_agent`) + isolated Demo Switcher policy | Production tenants strictly locked to 1 profile; no vertical filter sidebar or modal overlays |
| `packages/country-packs` | Declarative Strategy Registry for Wave 1 (`UAE`, `CY`, `ES`, `AM`, `TR`, `GE`) & Wave 2 extensibility | Zero cross-country conditionals in core collections; isolated golden-file tests per country |
| `packages/feed-adapters` | Pluggable `IngestionAdapter` & atomic outbound XML/JSON feed generators (`bayut`, `propertyfinder`, `kyero-v3.9.1`, `idealista-json`, `generic-regional`) | XSD/JSON Schema validation before atomic R2 swap (never wipes live portal inventory) |
| `packages/crm-adapters` | Zero-lead-drop outbox delivery (`bitrix24`, `kommo`, `follow-up-boss`, signed webhook) | Transactional Postgres write first; exponential backoff retries; HMAC-SHA256 webhook verify |
| `infra/` & `scripts/` | Docker/Coolify/Terraform (Hetzner Staging `$30/mo`, Tier A `$199/mo`, Tier B HA `$356/mo`, Tier C `$686/mo`, Contour B standalone) + `export-tenant.ts` | Zero Lock-in SLA exportability + 1-week DevOps handover readiness |

---

## 3. Cross-Cutting Invariants

1. **Multi-Tenant & VOW Isolation**: All collections scoped via `@payloadcms/plugin-multi-tenant`; `properties.visibility === 'private_client'` strictly gated server-side on `private-clients.ndaApproved === true`.
2. **Migration & PostGIS Safety**: `push: false` in production; Drizzle migrations run inside `entrypoint.sh` prior to `node server.js`; CI enforces PR `#19332` `point` versioning regression test.
3. **Compliance-as-a-Moat**: Every `active` publish passes through `CountryPack.validatePublish()`; all leads carry immutable `consentArtifact` (`inboundEnquiryVerified: true`, SHA-256 disclosure hash).
4. **Performance & SEO**: `LCP <= 2.2s`, `INP <= 150ms`, initial JS `< 180 KB` gzip, `CLS <= 0.05`, PostGIS `p95 <= 80ms @ 100k`, SSR JSON-LD graph for AI crawlers, honest HTTP 404 on empty facets, `< 2s` multi-replica Redis invalidation.
