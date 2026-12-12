# Quickstart & Operational Runbook: `real-estate-payload-core`

- **Feature**: `002-real-estate-payload-core` (Stage 1 Full 6-Week Multi-Tenant MVP)
- **Supported Modes**: Local Dev, Staging Demo (`CX33` `$30/mo`), Contour A Managed HA (`Tier A/B/C`), Contour B Standalone Boilerplate

---

## 1. Local Development Setup

### Prerequisites
- `Node.js 24 LTS (>= 24.22.3)`
- `pnpm 10.x`
- `Docker` & `Docker Compose`

### Bootstrap Steps
```bash
# 1. Install dependencies across workspace
pnpm install

# 2. Copy environment template (never commit real secrets)
cp .env.example .env

# 3. Start local PostGIS + Redis + MinIO (R2 emulator)
docker compose -f infra/docker/docker-compose.dev.yml up -d

# 4. Run Drizzle/Payload migrations (push: false enforced!)
pnpm --filter @re/web payload migrate

# 5. Seed 6 Wave 1 demo tenants (UAE, CY, ES, AM, TR, GE) + urban_agency & luxury switcher
pnpm tsx scripts/seed-demo.ts

# 6. Start development server
pnpm --filter @re/web dev
```

### Demo Showcase Switcher (`DEMO_MODE=true`)
- Open `http://localhost:3000/en`
- Use the top Demo Switcher bar to toggle between:
  - **Profile**: `urban_agency` (Split View + MapLibre/PMTiles + horizontal filters) ↔ `luxury` (editorial full-bleed + Private Exclusives NDA vault + currency switcher)
  - **Wave 1 Market**: `UAE (Dubai)`, `Cyprus`, `Spain`, `Armenia`, `Turkey`, `Georgia`
- Set `DEMO_MODE=false` in production; switcher code path is completely disabled for production tenants.

---

## 2. Production Build & Container Entrypoint (Migration Safety)

```bash
# Build standalone Next.js + Payload bundle (ZERO database connection needed during build)
pnpm --filter @re/web build

# Production container entrypoint (apps/web/entrypoint.sh):
# 1. pnpm payload migrate     (applies checked-in Drizzle SQL migrations with push: false; Expand/Contract policy)
# 2. exec node server.js      (starts Next.js standalone server with @neshca/cache-handler Redis + OTel instrumentation)
```

### Disaster Recovery Targets & Migration Rollback
- **DR Targets (Managed Cluster)**: **`RTO <= 30 min`**, **`RPO <= 15 min`** via continuous PostgreSQL WAL archiving to Cloudflare R2 + daily PITR base snapshots.
- **Down-Migration Rollback Verification**:
  ```bash
  pnpm --filter @re/web payload migrate
  pnpm --filter @re/web payload migrate:down
  pnpm --filter @re/web payload migrate
  ```
  All schema evolutions follow the 4-phase Expand/Contract lifecycle (see `data-model.md` §4).

---

## 3. Infrastructure Deployment Modes

### Mode A: Staging & Outreach Demo (`$30/mo` Hetzner `CX33` — Stop-Loss Compliant)
```bash
docker compose -f infra/docker/docker-compose.staging.yml up -d --build
```
Runs App + PostGIS + Redis + Caddy TLS on a single `CX33`, reading PMTiles & media from Cloudflare R2 (`$0` egress).

### Mode B: Contour A Managed Cluster (Hetzner Post-June 2026 Terraform)
```bash
cd infra/terraform/hetzner
terraform init
terraform apply -var="tier=tier_a"   # 1–5 clients ($199/mo): CPX32 + CCX23 DB + CX23 Redis/Jobs
# Scale to HA at 6+ clients:
terraform apply -var="tier=tier_b"   # 6–20 clients ($356/mo): 2× CPX32 + LB11 + CCX33 + CX33
```

### Mode C: Contour B B2B Studio Boilerplate (Standalone Turnkey)
```bash
docker compose -f infra/docker/docker-compose.standalone.yml up -d
# Or import infra/coolify/template.json directly into Coolify.
```

---

## 4. Zero Lock-In Tenant Export CLI (`FR-036`)

Exports a single tenant's complete PostgreSQL data slice, Cloudflare R2 media objects, and standalone `.env` manifest:
```bash
pnpm tsx scripts/export-tenant.ts \
  --tenant-slug dubai-prime-realty \
  --output ./exports/dubai-prime-realty-$(date +%Y%m%d)
```

---

## 5. Verification & CI Quality Gates

```bash
# 1. Supply chain, lockfile & security CVE audit (0 critical/high CVEs, 0 AGPL/GPL npm packages)
pnpm install --frozen-lockfile
pnpm audit --audit-level=high
pnpm licenses list --json | node scripts/check-licenses.mjs

# 2. Typecheck & Lint
pnpm typecheck && pnpm lint

# 3. Unit tests (all 6 Wave 1 country packs golden files + profile validator + feed XML snapshots)
pnpm test:unit

# 4. PostGIS spatial & multi-tenant integration tests + 100k latency benchmark (p95 <= 80ms)
pnpm test:integration
pnpm tsx scripts/benchmark-postgis.ts

# 5. Playwright E2E (3 profiles, Demo Switcher, PR #19332 point versioning guard, VOW NDA gate, WCAG 2.1 AA axe-core)
pnpm test:e2e

# 6. Lighthouse Mobile CI (LCP <= 2.2s, CLS <= 0.05, initial JS < 180 KB gzip)
pnpm test:lighthouse
```
