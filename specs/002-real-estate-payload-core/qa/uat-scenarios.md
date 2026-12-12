# User Acceptance Testing (UAT) Scenarios: `real-estate-payload-core`

- **Feature**: `001-real-estate-payload-core` (v2.1 — Stage 1 Full 6-Week Multi-Tenant MVP)
- **Purpose**: Validate end-to-end **business outcomes** from target customer personas without engineer/support intervention (distinct from technical QA bug hunting in `test-cases.md`).

---

## UAT-001: Dubai Brokerage Director Launches a DLD-Compliant Site & Captures Zero-Drop Leads
- **Target Persona**: Managing Director of a licensed 15-broker Dubai real estate agency (Contour A ICP, `$2,500 + $299/mo` or `$5,490/yr` SWIFT).
- **Business Goal**: Publish compliant Dubai listings with Madmoun QR, capture direct leads into Bitrix24/Kommo without losing a single inquiry during CRM outages, and hold Circular 02-2026 inbound-enquiry proof without calling support.
- **Success Criteria**:
  1. Director cannot accidentally publish an illegal listing missing Trakheesi Permit, Madmoun QR, ORN, or agent BRN (clear actionable error in Admin UI).
  2. Public buyer submits a tour request and clicks the corporate Telegram bot; both inquiries appear in agency CRM with `inboundEnquiryVerified: true` audit record—even after simulating a temporary CRM outage.
  3. Director can toggle the outreach Demo Switcher between `urban_agency` and `luxury` on the staging showcase in under 3 seconds to select their contracted profile.
- **Validation Steps**:
  1. Log into Payload Admin as Tenant Admin for `dubai-prime-demo` (`marketRegion: 'UAE'`, `profile: 'urban_agency'`).
  2. Attempt to publish a draft Marina 2BR listing without `uaeTrakheesiPermit`; verify save is rejected with clear DLD field guidance.
  3. Fill `uaeTrakheesiPermit`, `uaeMadmounQrUrl`, and assign a licensed BRN agent; publish successfully and verify the live PDP shows the scannable Madmoun QR and 4% DLD + Trustee Closing Cost calculator.
  4. Disconnect the test Kommo/Bitrix24 webhook endpoint, submit 3 tour inquiries + 1 corporate Telegram bot inquiry on the PDP, restore webhook, and confirm all 4 leads appear in CRM with full UTM & consent audit trail.
- **Business Sign-off**: `[PENDING]`

---

## UAT-002: Cross-Border Buyer Evaluates Cyprus & Spain Properties Transparently on 4G Mobile
- **Target Persona**: European/CIS cross-border buyer browsing Limassol (`CY`) and Alicante (`ES`) properties on a smartphone over 4G.
- **Business Goal**: Quickly compare verified listings on an interactive map, confirm clean Title Deed / legal rental terms, and calculate exact All-in Closing Costs (`5%`/`19%` Cyprus VAT or Spanish regional `ITP`/`IVA+AJD`) without bait-and-switch surprises.
- **Success Criteria**:
  1. Mobile pages feel instant (`LCP <= 2.2s`), map panning and polygon drawing filter properties cleanly without cluttered sidebars or popup modals.
  2. Cyprus PDP displays agency `Law 71(I)/2010` license, Title Deed status, 1-click DLS link, and switches accurately between `5%` primary-residence VAT and `19%` standard VAT.
  3. Spain rental catalog never charges unlawful tenant brokerage fees (`RDL 29/2026`), and Spain sale PDPs show Energy Certificate (`CEE`) + regional `ITP` breakdown with zero false Golden Visa claims.
- **Validation Steps**:
  1. Open the Cyprus demo (`urban_agency`) on mobile 4G throttling, switch language `EN → RU`, draw a polygon over Limassol coast on MapLibre, and open a new-build apartment PDP.
  2. Toggle the Closing Cost calculator between "Primary Residence (5% VAT)" and "Investment (19% VAT)" and inspect the Safe Payment checklist.
  3. Switch to the Spain demo, inspect a long-term rental (confirming Landlord-paid commission) and a coastal villa sale (confirming `CEE` rating + `ITP` calculation + Registradores link).
- **Business Sign-off**: `[PENDING]`

---

## UAT-003: Relocation Agency Operates Compliant Armenia, Georgia & Turkey Inventory Without Scrapers
- **Target Persona**: Founder / Listing Manager of a cross-border relocation brokerage operating in Yerevan (`AM`), Tbilisi/Batumi (`GE`), and Antalya/Istanbul (`TR`).
- **Business Goal**: Manage localized Russian/English/local inventory with true post-Soviet total-room counts, official cadastre links (`e-cadastre.am`, `napr.gov.ge`, `TKGM`), EİDS verification in Turkey, and clean outbound XML feeds without risking portal bans or broken feeds.
- **Success Criteria**:
  1. Armenia & Georgia listings clearly display total rooms alongside bedrooms (`post_soviet_total_rooms`), dual currencies (`AMD/USD`, `USD/GEL`), shell finish (`black_frame`/`white_frame`/`turnkey`), and 1-click official cadastre verification.
  2. Turkey agency cannot publish an unverified EİDS listing; live Turkey PDPs display Tapu status, `Güvenli Ödeme` notice, `4%` Tapu Harcı calculator, and `closed_district`/Ikamet disclaimer.
  3. Outbound `/api/feeds/[tenantSlug]/generic-regional.xml` remains live and intact even if an editor enters invalid characters in one draft listing.
- **Validation Steps**:
  1. Inspect seeded Armenia (`AM`) and Georgia (`GE`) listings, verify 1-click `e-cadastre.am` and `napr.gov.ge` links, Georgia `non_agricultural_verified` land badge, and `0%` Georgian transfer tax calculator.
  2. In the Turkey (`TR`) tenant, attempt to publish a listing with `trEidsVerified: false` (blocked), then verify EİDS and publish; confirm PDP displays `Yetki Belgesi` and statutory commission disclosure.
  3. Fetch `/api/feeds/<tenant>/generic-regional.xml`, verify valid XML schema output, and test Telegram corporate bot deep-link capture from a PDP.
- **Business Sign-off**: `[PENDING]`

---

## UAT-004: UHNW Private-Client Buyer Inspects NDA-Gated Off-Market Residences (`luxury` Profile)
- **Target Persona**: HNW/UHNW investor invited by a luxury boutique brokerage (`profile: 'luxury'`).
- **Business Goal**: Experience a calm, editorial full-bleed showcase with instant currency/unit switching (`EUR`/`USD`/`AED`, `m²`/`sq ft`) and securely inspect confidential off-market listings only after NDA approval.
- **Success Criteria**:
  1. Unauthenticated visitors and unapproved accounts see `0` off-market listings anywhere in UI, search API, or sitemap.
  2. Approved NDA client logs into `/private-exclusives`, views off-market residences with `Call for Price`, switches units/currencies seamlessly, and books a Private Consultation.
  3. Luxury Hero stays uncluttered (zero multi-filter search bars or mass-market map grids above the fold).
- **Validation Steps**:
  1. Visit the `luxury` demo tenant anonymously; confirm editorial Hero, switch currency `EUR → USD` and units `m² → sq ft`, and verify `/private-exclusives` denies access.
  2. Register a test private client (`ndaApproved: false`), verify off-market listings remain invisible via both UI and `/api/catalog/search`.
  3. Approve NDA in Payload Admin (`ndaApproved: true`), reload `/private-exclusives`, inspect the off-market villa, save it to Favorites, and submit a Private Consultation request.
- **Business Sign-off**: `[PENDING]`

---

## UAT-005: Contour B Web Studio Tech Lead Deploys Standalone Boilerplate Without Vendor Lock-In
- **Target Persona**: CTO / Lead Developer at a web studio purchasing the `$799` Contour B Developer Boilerplate.
- **Business Goal**: Clone the repository, boot a fresh single-tenant production instance using Docker Compose / Coolify in under 30 minutes without modifying core code, and pass security & migration checks.
- **Success Criteria**:
  1. Fresh container startup runs Drizzle migrations cleanly (`push: false`, PostGIS `spatial_ref_sys` untouched) with zero database required during `pnpm build`.
  2. Studio switches `tenant.profile` between `urban_agency`, `luxury`, and `solo_agent` and verifies deterministic UI & block rules.
  3. `pnpm audit --audit-level=high` returns `0` critical/high vulnerabilities.
- **Validation Steps**:
  1. Follow `quickstart.md` Mode C (`docker-compose.standalone.yml`) on a clean host with fresh `.env`.
  2. Confirm `/api/health` returns `200 OK` (`postgis: true, redis: true`) and create a single `solo_agent` tenant.
  3. Attempt to add a 2nd active agent (confirm blocked by `solo_agent` policy) and verify `pnpm audit` passes.
- **Business Sign-off**: `[PENDING]`

---

## UAT-006: Managed Agency Exercises Contractual Zero Lock-In Exit SLA
- **Target Persona**: Agency Owner canceling Contour A Managed hosting after 12 months and migrating to an internal server.
- **Business Goal**: Receive a complete, self-contained export of their listings, leads, consent artifacts, media assets, and codebase config and restore it independently with zero data loss.
- **Success Criteria**:
  1. Operator runs `scripts/export-tenant.ts --tenant-slug <agency>` and produces a clean portable bundle containing ONLY that tenant's SQL rows (zero leakage from other tenants) plus R2 media assets.
  2. Restoring the bundle into a standalone Docker container brings up the agency's full site with identical listings, media URLs, and legal `consentArtifact` hashes.
- **Validation Steps**:
  1. Run `export-tenant.ts` for one tenant on a multi-tenant staging DB containing 6 tenants.
  2. Inspect the exported SQL dump to confirm `0` rows from the other 5 tenants exist.
  3. Restore into a fresh standalone container and verify listing count, images, and lead audit records match 100%.
- **Business Sign-off**: `[PENDING]`
