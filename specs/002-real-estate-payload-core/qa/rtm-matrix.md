# Requirements & Risk Traceability Matrix (RTM): `real-estate-payload-core`

- **Feature**: `001-real-estate-payload-core` (v2.1 — Stage 1 Full 6-Week Multi-Tenant MVP)
- **Standard**: ISO/IEC/IEEE 29119-2/3/4:2021
- **Date**: 2026-12-11
- **Risk Formula**: `Risk Score = Impact (1–5) × Probability (1–5)`
  - `≥ 20` (**Critical**): Decision Table + State Transition + 7-Point BVA + Error Guessing + Exploratory Charter + UAT
  - `15–19` (**High**): BVA + Decision Table + Negative + Network Failure
  - `6–14` (**Medium**): Equivalence Partitioning + Basic Negative + UI/UX
  - `1–5` (**Low**): Smoke Positive (Happy Path)

---

## 1. Functional Requirements Traceability Matrix (38/38 FRs — 100% Covered)

| Req ID | Суть | Impact | Prob | Risk Score | Test Tier | Test Cases | Task | Implementation PR | Defect IDs |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- | :--- | :--- | :--- |
| **FR-001** | Multi-tenant isolation (`Host` → `tenants.domains[]`) & VOW `ndaApproved` server-side gate | 5 | 4 | **20 (Critical)** | Smoke / Regression | `TC-REPC-001`, `TC-REPC-002`, `TC-REPC-003`, `TC-REPC-004`, `UAT-004`, `EC-01` | `T010`, `T014`, `T017`, `T018`, `T050` | `[PENDING]` | `[NONE]` |
| **FR-002** | Strict 3-profile enforcement (`urban_agency`/`luxury`/`solo_agent`) + isolated Demo Profile Switcher (`demoMode: true`) | 4 | 4 | **16 (High)** | Smoke / Sanity | `TC-REPC-005`, `TC-REPC-006`, `TC-REPC-007`, `TC-REPC-008`, `UAT-001` | `T008`, `T013`, `T016`, `T030`, `T031`, `T053` | `[PENDING]` | `[NONE]` |
| **FR-003** | Canonical `m²` storage + ISO 4217 currency & render-time conversion (`m²` ↔ `sq ft`) | 3 | 3 | **9 (Medium)** | Regression | `TC-REPC-009` | `T014`, `T028` | `[PENDING]` | `[NONE]` |
| **FR-004** | `roomCountDisplayMode` (`bedrooms` vs `post_soviet_total_rooms` for AM/GE/RS) | 3 | 3 | **9 (Medium)** | Sanity | `TC-REPC-010` | `T010`, `T023`, `T025`, `T028` | `[PENDING]` | `[NONE]` |
| **FR-005** | PostGIS `bbox` & `Draw on Map` (`ST_Within`) spatial search + GiST/B-Tree indexes | 4 | 4 | **16 (High)** | Smoke / Sanity | `TC-REPC-011`, `TC-REPC-012` | `T009`, `T027`, `T051` | `[PENDING]` | `[NONE]` |
| **FR-006** | 6-decimal GeoJSON pin stripping + lazy MapLibre GL JS + Protomaps PMTiles on R2 + Supercluster | 4 | 3 | **12 (Medium)** | Sanity | `TC-REPC-013` | `T027`, `T029` | `[PENDING]` | `[NONE]` |
| **FR-007** | Horizontal top filter bar in `urban_agency` Split View (zero vertical sidebars, modals, or ads) | 3 | 3 | **9 (Medium)** | Regression | `TC-REPC-006`, `TC-REPC-014` | `T030` | `[PENDING]` | `[NONE]` |
| **FR-008** | PDP Gallery + `Floor Plans` tab + click-to-load Video & Matterport (`play=0&wh=0`) facade | 3 | 3 | **9 (Medium)** | Sanity | `TC-REPC-015` | `T033` | `[PENDING]` | `[NONE]` |
| **FR-009** | Declarative `CountryPack` Strategy Registry isolating all 6 Wave 1 jurisdictions (`UAE/CY/ES/AM/TR/GE`) | 4 | 4 | **16 (High)** | Sanity / Regression | `TC-REPC-016` | `T019`, `T026` | `[PENDING]` | `[NONE]` |
| **FR-010** | UAE DLD/Trakheesi/Madmoun QR/ORN/BRN pre-publish blocker & Circular 02-2026 `inboundEnquiryVerified` | 5 | 4 | **20 (Critical)** | Smoke / Regression | `TC-REPC-017`, `TC-REPC-018`, `TC-REPC-019`, `UAT-001`, `EC-02` | `T020`, `T026` | `[PENDING]` | `[NONE]` |
| **FR-011** | Cyprus `Law 71(I)/2010` license badge, Title Deed status/ref blocker & 5%/19% VAT calculator | 4 | 4 | **16 (High)** | Sanity | `TC-REPC-020`, `TC-REPC-021`, `UAT-002` | `T021`, `T026` | `[PENDING]` | `[NONE]` |
| **FR-012** | Spain `RDL 29/2026` tenant rental-fee hard blocker, STR `VUT/HUT/VFT` code, `CEE`, ban on `NRUA`/Golden Visa | 5 | 4 | **20 (Critical)** | Smoke / Regression | `TC-REPC-022`, `TC-REPC-023`, `TC-REPC-024`, `UAT-002`, `EC-02` | `T022`, `T026` | `[PENDING]` | `[NONE]` |
| **FR-013** | Turkey EİDS v2.3 (`trTasinmazNo`, `trEidsVerified`, expiry), `yetkiBelgesiNo`, Tapu/Güvenli Ödeme, KVKK | 5 | 4 | **20 (Critical)** | Smoke / Regression | `TC-REPC-025`, `TC-REPC-026`, `TC-REPC-027`, `UAT-003`, `EC-02` | `T024`, `T026` | `[PENDING]` | `[NONE]` |
| **FR-013a** | Armenia E-Cadastre link, `armeniaCertNo`, `post_soviet_total_rooms`, AMD/USD & Cadastre/Notary calc | 3 | 3 | **9 (Medium)** | Sanity | `TC-REPC-010`, `TC-REPC-028`, `UAT-003` | `T023`, `T026` | `[PENDING]` | `[NONE]` |
| **FR-013b** | Georgia NAPR extract link, `non_agricultural_verified` foreign land guard, `frameCondition`, 0% transfer calc | 4 | 4 | **16 (High)** | Sanity | `TC-REPC-029`, `TC-REPC-030`, `UAT-003` | `T025`, `T026` | `[PENDING]` | `[NONE]` |
| **FR-014** | *(Wave 2 Stub)* Montenegro `89/2025` & `91/2025` schema columns & registry placeholder | 2 | 2 | **4 (Low)** | Extended | `TC-REPC-031` | `T014`, `T026` | `[PENDING]` | `[NONE]` |
| **FR-015** | *(Wave 2 Stub)* Thailand/Bali anti-nominee schema guard & universal prohibited-claim filter | 4 | 2 | **8 (Medium)** | Regression | `TC-REPC-031` | `T014`, `T019`, `T026` | `[PENDING]` | `[NONE]` |
| **FR-016** | *(Wave 2 Stub)* UK DMCC Act 2024 schema columns & registry placeholder | 2 | 2 | **4 (Low)** | Extended | `TC-REPC-031` | `T014`, `T026` | `[PENDING]` | `[NONE]` |
| **FR-017** | *(Wave 2 Stub)* US/CA IDX/TCPA/Zillow LAS schema columns & global `STOP` opt-out suppression | 3 | 3 | **9 (Medium)** | Regression | `TC-REPC-031`, `TC-REPC-037` | `T014`, `T015`, `T039` | `[PENDING]` | `[NONE]` |
| **FR-018** | Transactional lead Server Action (Zod + Turnstile + honeypot + rate limit + immutable `consentArtifact`, no form-builder) | 5 | 5 | **25 (Critical)** | Smoke / Regression | `TC-REPC-032`, `TC-REPC-033`, `TC-REPC-034`, `TC-REPC-035`, `UAT-001`, `EC-03` | `T015`, `T036`, `T037`, `T041` | `[PENDING]` | `[NONE]` |
| **FR-019** | Corporate Telegram/WhatsApp/Viber deep-link funnel recording `inboundEnquiryVerified: true` | 4 | 4 | **16 (High)** | Smoke / Sanity | `TC-REPC-036`, `UAT-003` | `T038`, `T041` | `[PENDING]` | `[NONE]` |
| **FR-020** | Telegram anti-phishing static filter (forbidding external payment/deposit links) & server-only bot tokens | 5 | 3 | **15 (High)** | Smoke / Security | `TC-REPC-036` | `T038` | `[PENDING]` | `[NONE]` |
| **FR-021** | `payload-jobs` `crm-outbox` worker with exponential backoff retry & `> 30 min` operator alert (`0` lost leads) | 5 | 5 | **25 (Critical)** | Smoke / Regression | `TC-REPC-035`, `TC-REPC-037`, `UAT-001`, `EC-03` | `T040`, `T050` | `[PENDING]` | `[NONE]` |
| **FR-022** | Pluggable CRM adapters (`Bitrix24`, `Kommo`, `Follow Up Boss` HMAC + `<10s` 2xx, Generic Signed Webhook) | 4 | 4 | **16 (High)** | Sanity | `TC-REPC-037`, `TC-REPC-038` | `T035`, `T039` | `[PENDING]` | `[NONE]` |
| **FR-023** | Pluggable `IngestionAdapter` (`bayut-pf-xml`, `kyero-v3.9.1`, `generic-regional-xml`) idempotent upsert & 24h stale archive | 4 | 4 | **16 (High)** | Sanity | `TC-REPC-039` | `T042`, `T043` | `[PENDING]` | `[NONE]` |
| **FR-024** | Atomic outbound `/api/feeds/[tenantSlug]/[format]` (`bayut`, `propertyfinder`, `kyero-v3.9.1`, `idealista-json`, `generic-regional`) with XSD/JSON validation & rollback | 5 | 4 | **20 (Critical)** | Smoke / Regression | `TC-REPC-040`, `TC-REPC-041`, `TC-REPC-042`, `UAT-003`, `EC-04` | `T042`, `T043`, `T050` | `[PENDING]` | `[NONE]` |
| **FR-025** | Daily freshness auto-expiry job (`lastVerifiedAt + autoExpireDays` → `expired`) | 4 | 3 | **12 (Medium)** | Sanity | `TC-REPC-043` | `T043` | `[PENDING]` | `[NONE]` |
| **FR-026** | PDP 1-click official registry verify link, `cadastralCode`, `titleDeedStatus`, `frameCondition`, `lastVerifiedAt` | 3 | 3 | **9 (Medium)** | Sanity | `TC-REPC-028`, `TC-REPC-029`, `UAT-002` | `T033` | `[PENDING]` | `[NONE]` |
| **FR-027** | Declarative All-in Closing Cost calculator across all 6 Wave 1 markets + safe-payment checklist | 4 | 4 | **16 (High)** | Sanity | `TC-REPC-019`, `TC-REPC-021`, `TC-REPC-024`, `TC-REPC-027`, `TC-REPC-028`, `TC-REPC-030` | `T020`–`T025`, `T033` | `[PENDING]` | `[NONE]` |
| **FR-028** | Relocator filters (`addressRegistrationSupported`, `officialContractAvailable`, `titleDeedStatus`, `ownershipQuotaType`) & residency non-guarantee disclaimer | 3 | 3 | **9 (Medium)** | Regression | `TC-REPC-011`, `TC-REPC-030` | `T027`, `T032`, `T033` | `[PENDING]` | `[NONE]` |
| **FR-029** | Multilingual graceful fallback to tenant primary locale with quiet inline language label | 3 | 2 | **6 (Medium)** | Regression | `TC-REPC-044` | `T017`, `T028` | `[PENDING]` | `[NONE]` |
| **FR-030** | Canonical faceted routing order + `#hash` dynamic filters + `rel="canonical"` | 4 | 3 | **12 (Medium)** | Sanity | `TC-REPC-045` | `T032`, `T044` | `[PENDING]` | `[NONE]` |
| **FR-031** | Honest server-side `HTTP 404` on empty facets / invalid slugs / out-of-range pagination (zero `/404` redirect) | 4 | 4 | **16 (High)** | Smoke / Sanity | `TC-REPC-045` | `T032`, `T053` | `[PENDING]` | `[NONE]` |
| **FR-032** | Server-rendered HTML & JSON-LD graph (`RealEstateAgent`, `Person`, `BreadcrumbList`, `RealEstateListing`+`Offer`; zero `AggregateRating`) | 4 | 3 | **12 (Medium)** | Sanity | `TC-REPC-046` | `T044` | `[PENDING]` | `[NONE]` |
| **FR-033** | Distributed Redis cache (`@neshca/cache-handler`, `cacheMaxMemorySize: 0`) invalidating across replicas `< 2s` | 4 | 4 | **16 (High)** | Sanity | `TC-REPC-047` | `T045`, `T053` | `[PENDING]` | `[NONE]` |
| **FR-034** | GDPR/CPRA/KVKK analytics consent gate + `/api/admin/gdpr-dsr` export/erasure preserving anonymized legal hashes + PII log redaction | 5 | 3 | **15 (High)** | Sanity / Security | `TC-REPC-048` | `T046`, `T050`, `T057` | `[PENDING]` | `[NONE]` |
| **FR-035** | `payload >= 3.95.0` CVE pin, PR `#19332` `point` versioning regression guard, zero `NEXT_PUBLIC_*` secrets, PII-redacted structured logs | 5 | 4 | **20 (Critical)** | Smoke / Security | `TC-REPC-049`, `TC-REPC-050`, `UAT-005`, `EC-05` | `T002`, `T004`, `T006`, `T052`, `T057` | `[PENDING]` | `[NONE]` |
| **FR-036** | Zero Lock-in tenant export CLI (`Postgres slice + R2 media + standalone config`) | 4 | 3 | **12 (Medium)** | Regression | `TC-REPC-051`, `UAT-006` | `T047`, `T056` | `[PENDING]` | `[NONE]` |

---

## 2. NFR Traceability & Level 1 Evidence Table (10/10 NFRs — 100% Covered)

| NFR ID | Категория | Требование | Метод валидации | Инструмент | Threshold | Evidence (файл) | Статус |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **NFR-001** | Performance (LCP) | Mobile `LCP <= 2.2s` lab (4G), eager hero `<img>` `fetchpriority="high"`, zero mobile video autoplay | Automated synthetic audit (HP, Catalog, PDP across 3 profiles) | Lighthouse CI (`lighthouserc.json`) | `LCP <= 2200ms` | `[PENDING: qa/evidence/lighthouse-mobile.json]` | `[ ]` |
| **NFR-002** | Performance (INP & JS) | `INP <= 150ms`; initial client JS `< 180 KB` gzip; lazy MapLibre & click-facade Matterport | Bundle analyzer + synthetic interaction profiling | Next.js Bundle Analyzer + Lighthouse CI | `INP <= 150ms`, `JS < 180 KB gzip` | `[PENDING: qa/evidence/bundle-stats.json]` | `[ ]` |
| **NFR-003** | Visual Stability | `CLS <= 0.05` across Homepage, Split View, PDP | Synthetic layout shift measurement | Lighthouse CI + Playwright | `CLS <= 0.05` | `[PENDING: qa/evidence/lighthouse-mobile.json]` | `[ ]` |
| **NFR-004** | Spatial Latency | `p95 <= 80ms` on `100,000` properties (`bbox` + 5 composite filters) | PostGIS seeded benchmark (`scripts/benchmark-postgis.ts`) | `EXPLAIN ANALYZE` + k6 / tsx bench | `p95 <= 80ms`, GiST Index Scan | `[PENDING: qa/evidence/postgis-100k-bench.json]` | `[ ]` |
| **NFR-005** | Reliability / Outbox | `0` dropped leads during simulated `6-hour` CRM outage | Chaos/fault-injection integration test (`TC-REPC-035`) | Vitest + mock CRM returning `503` | `0` lost rows; `100%` synced on recovery | `[PENDING: qa/evidence/crm-outage-sim.log]` | `[ ]` |
| **NFR-006** | Accessibility | Native **WCAG 2.1 AA** (`0` critical/serious violations), zero JS overlays | Automated DOM a11y audit + keyboard-only manual pass | `@axe-core/playwright` (`T054`) | `0` critical/serious violations | `[PENDING: qa/evidence/axe-wcag21aa.json]` | `[ ]` |
| **NFR-007** | Security & Regressions | `0` critical/high CVEs; PR `#19332` `point` draft/versioning green | SCA audit + Playwright E2E (`TC-REPC-049`, `TC-REPC-050`) | `pnpm audit --audit-level=high` + Playwright | `0` critical/high CVEs; E2E PASS | `[PENDING: qa/evidence/pnpm-audit.json]` | `[ ]` |
| **NFR-008** | Cache Coherence | `< 2s` invalidation across `>= 2` Next.js replicas via Redis | 2-replica Docker smoke test (`TC-REPC-047`) | Playwright + `curl` against Replica A & B | `t_invalidate < 2000ms` | `[PENDING: qa/evidence/redis-ha-invalidation.log]` | `[ ]` |
| **NFR-009** | Disaster Recovery | Daily Postgres PITR + clean `push: false` migration + tenant export/restore drill | Restore drill on fresh DB (`TC-REPC-051`) | `scripts/export-tenant.ts` + `pg_restore` | 100% row/media parity; `spatial_ref_sys` intact | `[PENDING: qa/evidence/dr-restore-drill.log]` | `[ ]` |
| **NFR-010** | FinOps Budget | Stage 0/Demo `<= $30/mo` (`CX33`); Tier A `<= $199/mo`; Tier B `<= $356/mo` | Terraform plan cost check + Hetzner SKU verification | `terraform plan` + Infracost/SKU audit | Within tier ceilings | `[PENDING: qa/evidence/terraform-cost-audit.txt]` | `[ ]` |

---

## 3. Critical Risk (Risk ≥ 20) Technique Completeness Audit

All **7 Critical Risk areas** (`FR-001`, `FR-010`, `FR-012`, `FR-013`, `FR-018`/`FR-021`, `FR-024`, `FR-035`) have full coverage across every mandatory ISO 29119-4 technique:
- **Decision Tables**: `DT-01` (VOW & Tenant Access), `DT-02` (UAE/ES/TR Compliance Publish Gate), `DT-03` (Lead Intake Anti-Abuse & Outbox), `DT-04` (Atomic Feed Swap).
- **State Transition Tables**: `ST-01` (`properties.status` lifecycle), `ST-02` (`leads.crmSyncStatus` outbox lifecycle), `ST-03` (`feeds` atomic version pointer lifecycle).
- **7-Point BVA Schedules**: `BVA-01` (Lead `contactName`/`message` & Rate Limit window), `BVA-02` (UAE Trustee Fee AED 500k threshold & PostGIS `bbox`/polygon vertices), `BVA-03` (EİDS expiry date & `autoExpireDays` freshness boundary).
- **Error Guessing / Attack Patterns**: Cross-tenant header spoofing, NDA privilege escalation, SQLi/XSS/SSRF in `registryVerifyUrl` & `polygon`, Turnstile replay/honeypot bypass, malformed XXE/XML feed bomb, `NEXT_PUBLIC_` bundle leak scan.
- **Exploratory Charters**: `EC-01`..`EC-05` documented in `qa/test-cases.md`.
- **UAT Scenarios**: `UAT-001`..`UAT-006` documented in `qa/uat-scenarios.md`.

---

## 4. Defect Report Template (Mandatory for Staging/Manual Execution)

```markdown
### BUG-REPC-[NNN]: [Short Summary]
- **Severity**: Blocker / Critical / Major / Minor
- **Environment**: Staging CX33 / Local Dev / Tier A HA (commit SHA, tenant slug, marketRegion, profile)
- **Related TC / Req**: TC-REPC-XXX / FR-XXX / NFR-XXX
- **Steps to Reproduce**:
  1. ...
- **Actual Result**: ...
- **Expected Result**: ...
- **Level 1 Evidence**: (raw `curl -i` output, response JSON, PostgreSQL row dump, Playwright trace / Lighthouse JSON)
```
