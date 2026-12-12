# Regression & Test Execution Plan: `real-estate-payload-core`

- **Feature**: `001-real-estate-payload-core` (v2.1 — Stage 1 Full 6-Week Multi-Tenant MVP)
- **Purpose**: Time-boxed execution tiers preventing wasteful "run everything on every commit" bottlenecks while guaranteeing zero release regressions on Critical Risks (Risk ≥ 20).

---

## 1. Execution Tiers Summary

| Tier | Priority Scope | Time Box | Trigger | Release Gate Rule | Test Case Count |
| :--- | :--- | :---: | :--- | :--- | :---: |
| **Smoke Suite** | `P0` (Critical) | **`<= 15 min`** | Every PR merge & staging deploy (`CX33`) | **HARD BLOCKER**: Any single failure aborts deploy immediately | **19 TCs** |
| **Sanity Suite** | `P1` (High) | **`<= 45 min`** | Feature branch merge / daily staging build | Blocks promotion to Tier A/B production cluster | **25 TCs** |
| **Full Regression** | `P2` / `P3` + Full NFR + UAT | **`<= 3 hours`** | Weekly release candidate & Contour B version tag | Mandatory before customer onboarding or Contour B release | **7 TCs + 10 NFRs + 6 UATs** |

---

## 2. Smoke Suite (`P0` — `<= 15 min`, Staging Deploy Blocker)

Execute in automated CI + 5-minute manual spot-check after staging container boots:

1. **Tenant & VOW Isolation**: `TC-REPC-001`, `TC-REPC-002`, `TC-REPC-008`
2. **Demo Switcher & Core Spatial Search**: `TC-REPC-007`, `TC-REPC-011`
3. **Critical Country Compliance Blockers**: `TC-REPC-017`, `TC-REPC-018` (UAE), `TC-REPC-022`, `TC-REPC-023` (ES), `TC-REPC-025` (TR)
4. **Zero-Lead-Drop Capture, Anti-Abuse & Telegram Guard**: `TC-REPC-032`, `TC-REPC-033`, `TC-REPC-035`, `TC-REPC-036`
5. **Atomic Outbound Feeds & Honest 404**: `TC-REPC-040`, `TC-REPC-041`, `TC-REPC-045`
6. **PostGIS Point Versioning Guard & Security Baseline**: `TC-REPC-049`, `TC-REPC-050`

*(Note: Core 15–19 automated P0 checks execute in ~6–9 minutes in parallel Playwright/Vitest workers, leaving ~6 minutes for live staging health & spot checks within the 15-minute ceiling.)*

---

## 3. Sanity Suite (`P1` — `<= 45 min`, Subsystem Impact Matrix)

Run only the affected subsystem slice on targeted PRs, or the full Sanity Suite daily before production promotion:

| Changed Package / Subsystem | Mandatory Sanity TCs to Execute | Est. Duration |
| :--- | :--- | :---: |
| `packages/profile-engine` / `apps/web/src/components/profiles/` | `TC-REPC-003`, `TC-REPC-005`, `TC-REPC-006`, `TC-REPC-010`, `TC-REPC-013`, `TC-REPC-015` | 10 min |
| `packages/country-packs/` (any of the 6 Wave 1 countries) | `TC-REPC-016`, `TC-REPC-019`, `TC-REPC-020`, `TC-REPC-021`, `TC-REPC-024`, `TC-REPC-026`, `TC-REPC-027`, `TC-REPC-028`, `TC-REPC-029`, `TC-REPC-030` | 12 min |
| `apps/web/src/app/api/catalog/` & PostGIS indexes | `TC-REPC-012`, `TC-REPC-013` + `NFR-004` (`benchmark-postgis.ts`) | 8 min |
| `packages/crm-adapters/` & `apps/web/src/actions/` | `TC-REPC-034`, `TC-REPC-037`, `TC-REPC-038` | 8 min |
| `packages/feed-adapters/` & Jobs | `TC-REPC-039`, `TC-REPC-043` | 6 min |
| Caching, SEO & Privacy (`cache-handler`, JSON-LD, DSR) | `TC-REPC-046`, `TC-REPC-047`, `TC-REPC-048` | 10 min |

---

## 4. Full Regression & Pre-Release Gate (`P2/P3` + NFRs + Exploratory + UAT)

Executed before: (a) onboarding a paid Contour A pilot (`$2,500` / `$5,490` SWIFT), (b) tagging a Contour B Developer Boilerplate release (`$499/$799/$1,499`), or (c) upgrading `@payloadcms/*` minor/patch versions.

1. **Remaining Functional/Boundary TCs**: `TC-REPC-004`, `TC-REPC-009`, `TC-REPC-014`, `TC-REPC-031`, `TC-REPC-042`, `TC-REPC-044`, `TC-REPC-051`.
2. **All 10 Level-1 Evidence NFRs**:
   - `NFR-001`/`002`/`003`: Lighthouse Mobile CI (`LCP <= 2.2s`, `INP <= 150ms`, `JS < 180 KB`, `CLS <= 0.05`) → save `qa/evidence/lighthouse-mobile.json` & `bundle-stats.json`.
   - `NFR-004`: PostGIS 100k benchmark (`p95 <= 80ms`) → save `qa/evidence/postgis-100k-bench.json`.
   - `NFR-005`: 6h CRM outage simulation → save `qa/evidence/crm-outage-sim.log`.
   - `NFR-006`: `@axe-core/playwright` WCAG 2.1 AA (`0` critical/serious) → save `qa/evidence/axe-wcag21aa.json`.
   - `NFR-007`: `pnpm audit --audit-level=high` (`0` CVEs) + `TC-REPC-049` → save `qa/evidence/pnpm-audit.json`.
   - `NFR-008`: 2-replica Redis `< 2s` invalidation (`TC-REPC-047`) → save `qa/evidence/redis-ha-invalidation.log`.
   - `NFR-009`: Zero Lock-in export + fresh DB restore drill (`TC-REPC-051`) → save `qa/evidence/dr-restore-drill.log`.
   - `NFR-010`: Terraform SKU cost verification (`<= $30 / $199 / $356`) → save `qa/evidence/terraform-cost-audit.txt`.
3. **Exploratory Charters**: Run `EC-01`..`EC-05` (45 min each) on staging.
4. **Business UAT Sign-off**: Complete `UAT-001`..`UAT-006` (`qa/uat-scenarios.md`) and run `/speckit.qa-signoff`.

---

## 5. Defect Severity & Release Blocking Policy

| Severity | Definition | Release Action | Fix SLA |
| :--- | :--- | :--- | :--- |
| **Blocker** | Tenant/VOW data leak, illegal publish bypass (UAE/ES/TR), dropped lead, live XML feed wipe, PostGIS `point` crash, critical CVE | **Immediate Release Hold** | `< 4 hours` |
| **Critical** | Closing cost math error, broken MapLibre/PMTiles render, Redis stale cache `> 2s`, `LCP > 2.5s`, WCAG critical violation | **Blocks Production Promotion** | `< 24 hours` |
| **Major** | Non-critical UI glitch, fallback locale badge missing, minor feed formatting warning | Fix in current sprint | `< 3 business days` |
| **Minor** | Cosmetic spacing/copy typo | Backlog | Next release |
