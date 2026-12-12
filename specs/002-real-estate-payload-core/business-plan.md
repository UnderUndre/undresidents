# Business Plan Baseline: `real-estate-payload-core`

- **Version**: v1.0 (Consolidated from `bp_c764b8e7.md` & 12-Jurisdiction Forensic Audit)
- **Feature Slug**: `001-real-estate-payload-core`
- **Status**: Active Commercial Constraint for Spec & Architecture
- **Base Jurisdiction**: Armenia (Yerevan LLC — High-Tech 1% turnover regime under Laws HO-498-N / HO-500-N / GD 142-N until 2031-12-31)

---

## 1. Non-Negotiable Commercial & Operational Invariants

1. **Setup-Funded Zero CAC Payback (`Setup Fee = $2,500`)**:
   - Benchmark SMB SaaS churn ($250–$500 ARPA, ChartMogul Nov 2026) is `4.0%/mo` (`38.7%/yr`).
   - Every Contour A onboarding must charge a `$2,500` implementation fee upfront (`Setup GP Loaded = $1,473` after 16h setup labor & payment fees > `Loaded CAC = $1,100`), achieving `0.0 months` CAC payback and `6.2x` LTV:CAC even under pessimistic churn.
   - Free custom trials are explicitly prohibited; replaced by paid pilot (`$2,500`) with a 14-day NFR SLA money-back guarantee (`LCP <= 2.2s`, working CRM outbox).
2. **Two-Contour Monetization Architecture**:
   - **Contour A — Managed Multi-Tenant Cluster (`Compliance-as-a-Moat`, Flagship)**:
     - Pricing: `$2,500` setup + `$299/mo` (`$6,088` Year 1), or prioritized **Annual Lock-in**: `$2,500` setup + `$2,990/yr` (2 months free) = **`$5,490` via single B2B SWIFT**.
     - Target ICP: Licensed sales brokerages (`3–50` agents, commission `>= $6,400/deal`).
     - Wave 1 Technical Packs (All 6 active in Stage 1 MVP via isolated Strategy Pattern): **Dubai (UAE)** (~2,100 active offices with 6+ DLD deals; avg gross commission `$38,371/deal`), **Cyprus** (Limassol/Paphos/Larnaca, avg commission `~$13,000/deal`), **Coastal Spain** (`36,336` CNAE 6831 agencies), and **Export Turkey** for Contour A sales brokerages—paired with **Armenia** and **Georgia** packs to serve regional relocator agencies and immediate Contour B studio demand without cross-country coupling.
     - Wave 2 (Strictly gated on 2 prepaid pilots per country): **Phuket (Thailand)** (condo 49% freehold quota & registered leasehold only), **Montenegro** (`€150k+` sales), **Serbia**, and **US/UK/CA** via Repliers / Reapit.
     - Unit economics at 20 clients (post-June 2026 Hetzner CCX price hike): Cash COGS `$25.81/client/mo` (`91.4%` Cash GM); Fully-Loaded COGS `$85.81/client/mo` (`71.3%` Fully-Loaded GM; `68.0%` if shared Repliers MLS feed added).
   - **Contour B — B2B Developer Boilerplate (Cash-Flow & Tier 2/3 Markets)**:
     - Pricing: **`$499`** solo project / **`$799`** studio license (base) / **`$1,499`** unlimited agency license. One-time code license, zero hosting/support tail.
     - Target ICP: Web studios & developers in EU, UK, UAE, US, plus immediate Wave 1 regional markets (**Armenia, Georgia, Turkey, Cyprus, Spain, UAE**) and Tier 2/3 local markets (**Serbia, Montenegro**) where `$299/mo` exceeds local CRM prices by `3x–6x`.
     - Net margin: `93.8%` (`$749.46` net on `$799` after 5.2% MoR fee + 1% AM turnover tax).
3. **Dual-Rail Payment Infrastructure (Armenia Constraint)**:
   - Direct `Stripe Payments`, commercial `PayPal`, and `SEPA` are unavailable for Armenian LLCs.
   - Rail 1 (Primary Contour A): Direct **B2B SWIFT** invoices to Armenian LLC multi-currency account (`~0.45%–1.0%` fee, `$25–$50`).
   - Rail 2 (Primary MoR for Contour B & monthly cards): **Paddle** (`5% + $0.50`, handles global VAT/GST/Sales Tax, SWIFT/Payoneer payout).
   - Rail 3 (Backup MoR): **Polar.sh** (`Starter 5%+$0.50` / `Pro $20+3.8%+$0.40` via Stripe Connect Express, Armenia supported).
   - Explicit exclusion: `Lemon Squeezy` (waitlisted / `7.5%–8.4%` effective international fee).
4. **Armenia Tax Cliff Guardrail (`115,000,000 AMD` / `~$300k–$318k/yr`)**:
   - Exceeding `115M AMD` gross revenue triggers transition from `1%` HT turnover tax to `GTS` (`18%` CIT + `0%` export VAT + `200%` R&D payroll super-deduction). Revenue tracking in AMD must alert at `95M AMD`.
5. **Solo-Founder Capacity & Governance Triggers (`Bus Factor = 1`)**:
   - **Stop-Loss Gate (Stage 0, Days 1–30)**: Hard max direct spend **`$1,000`**. Go/No-Go gate to unlock 6-week MVP build: **>= 2 paid Contour A pilots** OR **>= 5 paid Contour B pre-orders (`$799`)**. Zero revenue at Day 30 = kill/pivot without burning 6 months.
   - **MRR Break-Even Milestones**: `2.1` clients (cluster survival `$609/mo`), `15.9` clients (Ramen Profitable `$4,566/mo` incl. `$3,500` founder draw), `32.5` clients (Bus-Factor Safe `$9,346/mo` incl. Engineer #1 + `$5,000` founder draw).
   - **Automated Hiring Triggers**: Hire **Support/DevOps Engineer #1** in Yerevan (`$2,500/mo`, 10% IT PIT) at **`12` active Managed clients**; hire **BDR / Partner Sales** (`$2,000/mo`) at **`28` active clients** (incentivized on paid setup + >3-month retention or annual SWIFT).
   - **Contractual Liability Firewall (MSA/SLA)**: Mandatory `Compliance Tool Disclaimer` — platform provides technical validators and audit logs, but legal validity of Trakheesi permits, Cyprus licenses, EİDS authorizations, Montenegro brokerage contracts, and tax filings remains solely the agency's responsibility. Liability cap = 3 months of client fees.
   - **Zero Lock-in SLA**: Contractually guaranteed 100% export of source code, PostgreSQL dump, and Cloudflare R2 media upon cancellation (primary differentiator vs Luxury Presence / Sierra Interactive).

---

## 2. Infrastructure Cost Tiers (Post-June 2026 Hetzner Pricing)

| Tier | Capacity | Topology | Monthly Cost (USD) | Per-Client Infra |
| :--- | :--- | :--- | :--- | :--- |
| **Staging / Demo** | 0 clients (Stage 0) | `1× CX33` + Cloudflare R2 + domain/Resend | `$30/mo` | — |
| **Tier A** | 1–5 clients | `1× CPX32` (App) + `1× CCX23` (Dedicated PostGIS DB) + `1× CX23` (Redis/Jobs) + R2/PMTiles/Backups | `$199/mo` | `$39.80–$199.00` |
| **Tier B (HA)** | 6–20 clients | `2× CPX32` + `1× CCX33` (Dedicated DB) + `1× CX33` (Redis/Jobs) + `LB11` + R2 (`$35`) + Monitoring/Backups (`$75`) | `$356/mo` | `$17.80` @ 20 |
| **Tier C (HA)** | 21–50 clients | `2× CPX42` + `1× CCX43` + `1× CX43` + `LB11` + R2/Monitoring | `$686/mo` | `$13.72` @ 50 |

---

## 3. Commercial Delta Impact on Technical Scope

- **Stage 1 (6-Week Full Multi-Tenant MVP Core — Approved Engineering Target)** ships with **6 declarative Wave 1 Country Packs** (`UAE`, `CY`, `ES`, `AM`, `TR`, `GE`) and modular feed adapters (`bayut`, `propertyfinder`, `kyero-v3.9.1`, `idealista-json`, `generic-regional`) isolated via a Strategy Pattern + golden-file tests to leverage AI-accelerated delivery without incurring cross-country regression debt.
- **Commercial Stop-Loss & Staging Discipline**: Deploy the seeded multi-country demo showcase (with `urban_agency` ↔ `luxury` Demo Profile Switcher) first on the `$30/mo` `CX33` staging node to run outreach and enforce the `$1,000` out-of-pocket spend Stop-Loss before provisioning paid Tier A (`$199/mo`) or Tier B (`$356/mo`) HA clusters.
- **Contour B Portability** MUST ensure the repository builds cleanly as a standalone single-tenant or multi-tenant Docker/Coolify/Terraform package with zero proprietary SaaS dependencies—enabling immediate B2B boilerplate sales in Armenia, Georgia, Turkey, Cyprus, Spain, and UAE.
