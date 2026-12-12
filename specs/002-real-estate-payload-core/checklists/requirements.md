# Specification Quality Checklist: `real-estate-payload-core`

- **Feature**: `001-real-estate-payload-core` (v2.0)
- **Validated Against**: ISO 29148 Requirements Quality + `speckit.full-spec` Gate + `business-plan.md` v1.0
- **Date**: 2026-12-11

---

## 1. Content & Commercial Alignment

- [x] **Business Plan Gate Honored**: `specs/001-real-estate-payload-core/business-plan.md` created and linked; commercial invariants (Contour A `$2,500 + $299/mo` or `$5,490/yr` SWIFT; Contour B `$499/$799/$1,499` Paddle/Polar; `$1,000` 30-day Stop-Loss; 115M AMD Armenia tax cliff; post-June 2026 Hetzner Tier A/B/C COGS) are reflected without contradiction.
- [x] **Clear Value Proposition & Explicit Non-Goals**: Via Negativa exclusions (no public portal/aggregator, no unofficial scrapers, no retail `$89` DIY template, no `plugin-form-builder`, no unapproved AI copy, no accessibility overlays, no nominee land promotion) are explicitly documented in Section 1.2.
- [x] **Controlled Multi-Country Architecture (6 Wave 1 Packs)**: Stage 1 MVP ships with 6 active Wave 1 jurisdictions (`UAE`, `CY`, `ES`, `AM`, `TR`, `GE`) strictly isolated behind a declarative `CountryPack` Strategy Pattern + golden-file tests (`FR-009`..`FR-013b`, `FR-023`, `FR-024`, `FR-027`); Wave 2 (`TH`, `ME`, `RS`, `UK`, `US`, `CA`) remains gated on 2 prepaid pilots per country.

## 2. Requirements Completeness & Testability (ISO 29148)

- [x] **Prioritized User Stories with Given/When/Then Scenarios**: 6 stories (`P1-1`..`P3-1`) covering Agency Director, Cross-Border Buyer/Relocator, Compliance Officer, Luxury Private-Client Buyer, Contour B Web Studio, and Phase 1.1 Viewing Protocol.
- [x] **Strict Profile Differentiation + Demo Switcher**: Exact non-overlapping contract for `urban_agency`, `luxury`, and `solo_agent` with config-level rejection of invalid mixes in production (`demoMode: false`), plus an isolated `urban_agency` ↔ `luxury` Demo Profile Switcher when `demoMode: true`.
- [x] **Complete Merged Data Model**: All 10 MVP collections (`tenants`, `properties`, `locations`, `developments`, `agents`, `leads`, `testimonials`, `pages`, `media`, `private-clients`) + Phase 1.1 `viewing-logs` incorporate both v1.0 RESO/US/UK/UAE fields and Delta v2.0 (`trustAndCadastre`, `complianceMeta`, `commissionAndRelocation`, Telegram/Viber handles, `inboundEnquiryVerified`).
- [x] **Measurable NFRs**: All 10 NFRs (`NFR-001`..`NFR-010`) specify exact numeric thresholds (`LCP <= 2.2s`, `INP <= 150ms`, `JS < 180 KB`, `CLS <= 0.05`, `p95 <= 80ms @ 100k`, `0` lost leads over 6h CRM downtime, `0` critical/high CVEs, WCAG 2.1 AA, Hetzner cost caps).
- [x] **Security & Platform Regressions Covered**: `payload >= 3.95.0` CVE baseline, `push: false` PostGIS protection, PR `#19332` `point` versioning regression test, Redis `@neshca/cache-handler`, atomic XML/JSON feed validation, Telegram anti-phishing rule, and server-only secret hygiene are all mandatory requirements.
- [x] **Edge Cases & Failure Modes Enumerated**: Section 8 covers CRM outage, malformed XML/JSON feeds, multi-country regression isolation, stale listings, multi-replica cache coherence, Turnstile bypass, and Reapit composite keys.

## 3. Clarification Budget & Readiness

- [x] **Zero Remaining `[NEEDS CLARIFICATION]` Markers**: All 3 Phase 2 Clarify questions resolved and locked in Section 9 (`spec.md` v2.1): 6 Wave 1 Country Packs (`UAE`, `CY`, `ES`, `AM`, `TR`, `GE`), Stage 1 full 6-week Multi-Tenant MVP target, and Demo Profile Switcher (`urban_agency` + `luxury`).
- [x] **Zero Contradictions**: Payload v1.0 TCO (`$68.15` pre-hike) is superseded cleanly by the updated June 2026 Hetzner business plan (`$25.81` Cash COGS / `$85.81` Fully-Loaded COGS at 20 clients); `business-plan.md` Section 3 aligned with locked Stage 1 scope.

## Validation Result

**PASS — Phase 1 (Specify) & Phase 2 (Clarify) Complete. Ready for `/speckit.full-plan` (`plan.md`, `data-model.md`, `contracts/`, `tasks.md`).**
