# Formal Test Case Specifications (ISO/IEC/IEEE 29119-3 & 29119-4): `real-estate-payload-core`

- **Feature**: `001-real-estate-payload-core` (v2.1 — Stage 1 Full 6-Week Multi-Tenant MVP)
- **Total Formal Test Cases**: `51` (`TC-REPC-001`–`TC-REPC-051`) + `4` Decision Tables + `3` State Transition Tables + `3` 7-Point BVA Schedules + `5` Exploratory Charters
- **Polarity Distribution**: `18` Positive (`35.3%`) / `33` Negative, Boundary & Security (`64.7%`) — satisfies `>= 60%` Anti-Slop negative/boundary requirement.
- **Anti-Slop Guarantee**: Every TC is atomic, independent (sets up its own preconditions), uses hardcoded test data, and asserts deterministic HTTP/UI/DB outcomes.

---

## Part A: Mandatory ISO 29119-4 Artifacts for Critical Risks (Risk ≥ 20)

### Decision Table DT-01: Multi-Tenant & VOW `private_client` Access (`FR-001`, Risk 20)
| Rule | Request Host Tenant | Session Auth | `user.tenant === reqTenant` | `user.ndaApproved` | `property.visibility` | Expected Result |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| R1 | Tenant A | Anon | N/A | N/A | `public` | `200 OK` (Tenant A `public` rows only; `0` Tenant B rows) |
| R2 | Tenant A | Anon | N/A | N/A | `private_client` | `0` rows returned (`404` on direct slug) |
| R3 | Tenant A | `private-clients` | `true` | `false` | `private_client` | `0` rows returned (`403`/`404`) |
| R4 | Tenant A | `private-clients` | `true` | `true` | `private_client` | `200 OK` (Tenant A off-market rows visible) |
| R5 | Tenant A | `private-clients` | `false` (Tenant B user) | `true` | `private_client` | `0` rows returned (strict tenant isolation) |

### Decision Table DT-02: Wave 1 Critical Publish Gates (`FR-010`, `FR-012`, `FR-013`, Risk 20)
| Rule | `marketRegion` | `status` Target | Key Regulatory Fields State | Expected Payload Hook Outcome |
| :---: | :---: | :---: | :--- | :--- |
| R1 | `UAE` | `active` | `uaeTrakheesiPermit` empty OR `uaeMadmounQrUrl` empty OR tenant `ornNumber` empty OR agent `BRN` empty | **REJECT** `400 ValidationError` citing missing DLD field(s) |
| R2 | `UAE` | `active` | All 4 DLD fields populated & HTTPS QR URL valid | **ALLOW** `200 OK` + PDP renders Madmoun QR |
| R3 | `ES` | `off_market` (draft) or `active` | `transactionType = 'rent'` AND `commissionPayer = 'tenant'` | **REJECT** `400 ValidationError` citing `RDL 29/2026` (`validateAlways`) |
| R4 | `ES` | `active` | STR rental missing `esRegionalTouristCode` OR containing `"NRUA"` / `"Golden Visa guaranteed"` | **REJECT** `400 ValidationError` |
| R5 | `TR` | `active` | `trEidsVerified = false` OR `trTasinmazNo` empty OR `trEidsExpiryDate < today` OR tenant `yetkiBelgesiNo` empty | **REJECT** `400 ValidationError` citing EİDS v2.3 / Yetki Belgesi |

### Decision Table DT-03: Lead Intake Anti-Abuse & Outbox (`FR-018`, `FR-021`, Risk 25)
| Rule | Honeypot Empty | Rate Limit (`<=5/10m`) | Turnstile Valid | Zod Valid | CRM Online | Expected Outcome |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| R1 | `false` | Any | Any | Any | Any | Silent reject `400`; `0` DB rows written |
| R2 | `true` | Exceeded (`6th` req) | Any | Any | Any | `429 Too Many Requests`; `0` DB rows written |
| R3 | `true` | OK | `false` | `true` | Any | `400 TURNSTILE_FAILED`; `0` DB rows written |
| R4 | `true` | OK | `true` | `true` | `true` | `200 { ok: true }`; Postgres `leads` + immutable `consentArtifact` committed; `crmSyncStatus -> 'synced'` |
| R5 | `true` | OK | `true` | `true` | `false` (`503` 6h) | `200 { ok: true }`; Postgres `leads` committed; `crmSyncStatus = 'pending'/'failed'`; retries until CRM up → `'synced'` |

### Decision Table DT-04: Atomic Outbound XML/JSON Feed Swap (`FR-024`, Risk 20)
| Rule | Generated Payload Valid (XSD/JSON Schema) | Non-Empty Active Listings | Expected R2/Redis Pointer Action | Live Endpoint Response |
| :---: | :---: | :---: | :--- | :--- |
| R1 | `true` | `>= 1` | Write new version + atomic swap `current` pointer + update ETag | Serves new XML/JSON (`200 OK`) |
| R2 | `false` (syntax/schema error) | Any | **ABORT** swap; retain prior `current` pointer; fire operator alert | Continues serving prior valid XML/JSON (`200 OK`) |
| R3 | `true` | `0` (unexpected wipe when prior > 5) | Guard threshold triggers manual review alert (or explicit empty feed only if tenant intentionally has 0 active) | Logs warning; prevents accidental portal wipe |

### State Transition Tables (`ST-01`, `ST-02`, `ST-03`)
- **ST-01 (`properties.status`)**: `off_market` → `active` (guarded by `CountryPack.validatePublish`) → `pending` → `sold`/`rented` | `active` → `expired` (via daily `listing-expiry` job when `lastVerifiedAt + autoExpireDays < now`) | `expired` → `active` (only after updating `lastVerifiedAt` and passing `validatePublish`). Invalid transition: `off_market` → `active` with missing mandatory compliance fields MUST remain `off_market`.
- **ST-02 (`leads.crmSyncStatus`)**: `(insert) -> pending` → `synced` (HTTP 2xx from CRM) | `pending` → `failed` (HTTP 5xx/timeout; increments `crmAttemptCount`; schedules exponential backoff retry; alerts operator at `> 30 min`) → `synced` (upon CRM recovery). Terminal immutable state: `consentArtifact` NEVER transitions after initial insert.
- **ST-03 (`feeds` atomic version)**: `v(N) live` → `v(N+1) staged` → (`validate === true` → `v(N+1) live`) | (`validate === false` → `v(N+1) discarded`, `v(N) remains live`).

### 7-Point Boundary Value Analysis (BVA) Schedules
- **BVA-01 (`submitLeadAction` `contactName` [2..120 chars] & Rate Limit [max 5 req / 10 min])**:
  - `contactName`: `1` (MIN-1: reject), `2` (MIN: accept), `3` (MIN+1: accept), `32` (NOMINAL: accept), `119` (MAX-1: accept), `120` (MAX: accept), `121` (MAX+1: reject).
  - Rate Limit: `0` (MIN-1: N/A), `1` (MIN: accept), `2` (MIN+1: accept), `3` (NOMINAL: accept), `4` (MAX-1: accept), `5` (MAX: accept), `6` (MAX+1: `429`).
- **BVA-02 (UAE Trustee Fee threshold `AED 500,000` & Polygon vertex limit `3..50`)**:
  - UAE Price: `499999` (MIN-1 below high tier → `AED 2,000 + 5% VAT`), `500000` (MIN high tier → `AED 4,000 + 5% VAT`), `500001` (MIN+1 → `AED 4,000 + 5% VAT`), `2500000` (NOMINAL), `999999999` (MAX-1), `1000000000` (MAX), `1000000001` (MAX+1: overflow/validation boundary).
  - Polygon vertices: `2` (MIN-1: reject `400`), `3` (MIN: accept), `4` (MIN+1: accept), `12` (NOMINAL: accept), `49` (MAX-1: accept), `50` (MAX: accept), `51` (MAX+1: reject `400`).
- **BVA-03 (`autoExpireDays` default `45` / UAE rent `30` & Turkey `trEidsExpiryDate`)**:
  - Age vs `autoExpireDays = 45`: `44d 23h` (MAX-1: stay `active`), `45d 00h` (MAX: stay `active`), `45d 01m` (MAX+1: transition to `expired`); `0d` (MIN: stay `active`), `-1d` (MIN-1 future date: warn/clamp), `1d` (MIN+1), `20d` (NOMINAL).

### Exploratory Charters (`EC-01`..`EC-05`, 45 min time-box each)
- **EC-01 (Multi-Tenant & VOW Escape)**: Explore GraphQL introspection, Payload REST `where[tenant][equals]=<otherTenantId>`, tampered `re_demo_tenant` cookies on prod domains, and direct R2 media URL guessing to confirm zero cross-tenant or VOW leakage.
- **EC-02 (Compliance Bypass Fuzzing)**: Explore draft-to-publish PATCH requests, bulk updates, whitespace-only permit strings (`"   "`), Unicode homoglyphs in banned `"NRUA"`/`"Golden Visa"` copy, and expired Turkey EİDS timestamps across timezones (`UTC` vs `Europe/Istanbul`).
- **EC-03 (Lead Capture Chaos & Double-Submit)**: Explore rapid double-clicks on `Schedule a Tour`, network drop mid-request, replay of an already-spent Turnstile token, and malformed UTF-8 emojis/RTL Arabic/Armenian/Georgian names through `crm-outbox`.
- **EC-04 (Feed Injection & XML Breaking Chars)**: Explore property descriptions containing raw `]]>`, unescaped `&`, control characters (`\u0007`), and missing photos to ensure XML generator escapes cleanly or triggers atomic rollback without corrupting the live feed.
- **EC-05 (PostGIS Point Versioning & Migration Edge Cases)**: Explore editing `location` coordinates 5 times in draft mode, reverting a version, publishing, and verifying `spatial_ref_sys` survives consecutive Drizzle migrations.

---

## Part B: Formal Test Cases (`TC-REPC-001`–`TC-REPC-051`)

### TC-REPC-001: Cross-Tenant Data Isolation on Hostname & Query Tampering
- **Traceability**: `FR-001`, `T010`, `T017`, `T018`, `T050`
- **Tier**: `[Smoke]`
- **Priority**: P0 (Critical)
- **Type**: Security / Negative
- **Technique**: Decision Table (`DT-01 R1`) + Error Guessing
- **Pre-conditions**: Two tenants seeded: `tenant-uae` (`id: 11111111-1111-4111-8111-111111111111`, domain `uae.staging.local`, 5 active properties) and `tenant-cy` (`id: 22222222-2222-4222-8222-222222222222`, domain `cy.staging.local`, 5 active properties).
- **Test Data**: `Host: uae.staging.local`; spoofed query `?tenant=22222222-2222-4222-8222-222222222222` and header `x-tenant-id: 22222222-2222-4222-8222-222222222222`.
- **Execution Steps**:
  1. Send `GET /api/catalog/search?tx=sale&tenant=22222222-2222-4222-8222-222222222222` with `Host: uae.staging.local` and spoofed `x-tenant-id` header.
  2. Send `GET /api/properties?where[tenant][equals]=22222222-2222-4222-8222-222222222222` with `Host: uae.staging.local`.
- **Expected Result**: Both responses return `200 OK` containing ONLY properties owned by `tenant-uae` (`0` rows from `tenant-cy`); client-supplied `x-tenant-id` and `tenant` query param are ignored.
- **Post-conditions**: None (read-only).

### TC-REPC-002: Anonymous & Unapproved `private-clients` Blocked from Off-Market Listings
- **Traceability**: `FR-001`, `T014`, `T015`, `T050`
- **Tier**: `[Smoke]`
- **Priority**: P0 (Critical)
- **Type**: Security / Negative
- **Technique**: Decision Table (`DT-01 R2, R3`)
- **Pre-conditions**: Tenant `luxury-dubai` has property `prop-vow-01` (`slug: palm-jumeirah-secret-villa`, `visibility: 'private_client'`, `status: 'active'`). Account `unapproved@test.com` exists in `private-clients` with `ndaApproved: false`.
- **Test Data**: Anonymous session; authenticated JWT for `unapproved@test.com`.
- **Execution Steps**:
  1. As anonymous user, send `GET /api/catalog/search?tx=sale` and `GET /en/property/palm-jumeirah-secret-villa`.
  2. Log in as `unapproved@test.com`, repeat `GET /api/catalog/search?tx=sale` and `GET /api/properties?where[visibility][equals]=private_client`.
- **Expected Result**: Search returns `0` matches for `prop-vow-01`; direct PDP returns `HTTP 404`; Payload REST query returns `{ docs: [], totalDocs: 0 }`.
- **Post-conditions**: Clear test session cookie.

### TC-REPC-003: NDA-Approved `private-clients` Access & Self-Approval Privilege Escalation Block
- **Traceability**: `FR-001`, `T014`, `T015`, `T034`
- **Tier**: `[Sanity]`
- **Priority**: P0 (Critical)
- **Type**: Security / Functional
- **Technique**: Decision Table (`DT-01 R4`) + Error Guessing
- **Pre-conditions**: User `unapproved@test.com` (`ndaApproved: false`) and user `vip@test.com` (`ndaApproved: true`) exist in `luxury-dubai`. Property `prop-vow-01` (`visibility: 'private_client'`) exists.
- **Test Data**: `PATCH /api/private-clients/<unapprovedId>` body `{"ndaApproved": true}`.
- **Execution Steps**:
  1. Authenticated as `unapproved@test.com`, send `PATCH` attempting to set own `ndaApproved: true`.
  2. Authenticated as `vip@test.com`, request `GET /en/private-exclusives` and `GET /api/catalog/search?tx=sale`.
- **Expected Result**: Step 1 keeps `ndaApproved === false` in PostgreSQL (`403` or field stripped by field-level access). Step 2 returns `200 OK` rendering `prop-vow-01` with `Call for Price` label.
- **Post-conditions**: Clear test sessions.

### TC-REPC-004: Cross-Tenant NDA Client Cannot Read Another Tenant's Private Vault
- **Traceability**: `FR-001`, `T014`, `T015`, `T050`
- **Tier**: `[Regression]`
- **Priority**: P0 (Critical)
- **Type**: Security / Negative
- **Technique**: Decision Table (`DT-01 R5`)
- **Pre-conditions**: `vip-cy@test.com` has `ndaApproved: true` on `tenant-cy`. `prop-vow-uae` (`visibility: 'private_client'`) belongs to `tenant-uae`.
- **Test Data**: Session cookie of `vip-cy@test.com` sent to `Host: uae.staging.local`.
- **Execution Steps**:
  1. Send `GET /api/catalog/search?tx=sale` and `GET /en/private-exclusives` with `Host: uae.staging.local` and `vip-cy@test.com` cookie.
- **Expected Result**: `0` `tenant-uae` off-market properties returned; `/en/private-exclusives` rejects cross-tenant session (`401`/`403` redirect to login).
- **Post-conditions**: Clear cookies.

### TC-REPC-005: `solo_agent` Profile Blocks Activating a Second Agent
- **Traceability**: `FR-002`, `T008`, `T013`
- **Tier**: `[Sanity]`
- **Priority**: P1 (High)
- **Type**: Negative / Boundary
- **Technique**: BVA (`maxActiveAgents = 1`: 1 allowed, 2 rejected)
- **Pre-conditions**: Tenant `solo-yerevan` has `profile: 'solo_agent'` and 1 active agent (`agent-01`, `isActive: true`).
- **Test Data**: Payload `POST /api/agents` with `{ fullName: "Second Broker", isActive: true, tenant: "<solo-yerevan-id>" }`.
- **Execution Steps**:
  1. As Tenant Admin of `solo-yerevan`, submit creation of `Second Broker` with `isActive: true`.
- **Expected Result**: `400 ValidationError` with message citing `solo_agent` single-agent cap; PostgreSQL `agents` count where `is_active = true` remains `1`.
- **Post-conditions**: None.

### TC-REPC-006: Profile Policy Rejects Forbidden Page Builder Blocks in `luxury` & `solo_agent`
- **Traceability**: `FR-002`, `FR-007`, `T008`, `T016`
- **Tier**: `[Sanity]`
- **Priority**: P1 (High)
- **Type**: Negative
- **Technique**: Equivalence Partitioning
- **Pre-conditions**: Tenant `luxury-dubai` (`profile: 'luxury'`).
- **Test Data**: Page `layout` containing disallowed block `urbanMassSearchHero` (only permitted in `urban_agency`).
- **Execution Steps**:
  1. As Tenant Admin of `luxury-dubai`, `PATCH /api/pages/<homeId>` injecting `urbanMassSearchHero` block into `layout`.
- **Expected Result**: `400 ValidationError` rejecting `urbanMassSearchHero` for `luxury` profile; page record unchanged in DB.
- **Post-conditions**: None.

### TC-REPC-007: Demo Profile Switcher Swaps Full Layout Only When `demoMode === true`
- **Traceability**: `FR-002`, `T018`, `T031`, `T053`
- **Tier**: `[Smoke]`
- **Priority**: P1 (High)
- **Type**: Functional / UI-UX
- **Technique**: State Transition (`demo-urban` ↔ `demo-luxury`)
- **Pre-conditions**: Environment `DEMO_MODE=true`; seeded `demo-urban-uae` (`demoMode: true`, `profile: 'urban_agency'`) and `demo-luxury-uae` (`demoMode: true`, `profile: 'luxury'`).
- **Test Data**: Click Demo Switcher toggle `"Luxury Editorial"`.
- **Execution Steps**:
  1. Open `/en` on demo host; assert `data-profile="urban_agency"` and Split View Search Hero visible.
  2. Click `"Luxury Editorial"` in `DemoProfileSwitcher`.
- **Expected Result**: Page reloads with `data-profile="luxury"`, full-bleed Hero (`<= 1` omnibar), zero mass-market 4-filter bar, and signed `re_demo_tenant` cookie set.
- **Post-conditions**: Clear `re_demo_tenant` cookie.

### TC-REPC-008: Production Tenant (`demoMode: false`) Ignores Demo Switcher Cookie
- **Traceability**: `FR-002`, `T018`, `T031`
- **Tier**: `[Smoke]`
- **Priority**: P0 (Critical)
- **Type**: Security / Negative
- **Technique**: Error Guessing
- **Pre-conditions**: Production tenant `prod-agency` (`demoMode: false`, `profile: 'urban_agency'`).
- **Test Data**: Cookie `re_demo_tenant=demo-luxury-uae` sent to `Host: prod-agency.com`.
- **Execution Steps**:
  1. Send `GET /en` to `Host: prod-agency.com` with `Cookie: re_demo_tenant=demo-luxury-uae`.
- **Expected Result**: Response renders `data-profile="urban_agency"`, `DemoProfileSwitcher` component is absent from DOM (`0` elements), and `luxury` tenant data is never loaded.
- **Post-conditions**: None.

### TC-REPC-009: Canonical `m²` Storage & Render-Time `m²` ↔ `sq ft` Conversion Accuracy
- **Traceability**: `FR-003`, `T014`, `T028`
- **Tier**: `[Regression]`
- **Priority**: P2 (Medium)
- **Type**: Functional / Boundary
- **Technique**: Equivalence Partitioning + BVA
- **Pre-conditions**: Property `prop-area-01` saved with `interiorAreaSqm: 100.00`, `priceAmount: 1000000`, `priceCurrency: 'EUR'`.
- **Test Data**: Unit toggle `sqm` → `sqft` (`1 m² = 10.7639 sq ft`).
- **Execution Steps**:
  1. Open PDP for `prop-area-01` in `sqm` mode; verify `"100 m²"`.
  2. Switch unit selector to `sq ft`.
  3. Query PostgreSQL `properties.interior_area_sqm`.
- **Expected Result**: UI displays `"1,076 sq ft"` (rounded integer); PostgreSQL value remains unchanged at canonical `100.00`.
- **Post-conditions**: Reset unit cookie.

### TC-REPC-010: Post-Soviet Total Rooms Display Mode (`AM`/`GE`) vs Bedrooms Mode (`UAE`)
- **Traceability**: `FR-004`, `FR-013a`, `T023`, `T028`
- **Tier**: `[Sanity]`
- **Priority**: P2 (Medium)
- **Type**: Functional / UI-UX
- **Technique**: Equivalence Partitioning
- **Pre-conditions**: Armenia property `prop-am-01` (`bedrooms: 2`, `totalRooms: 3`, tenant `roomCountDisplayMode: 'post_soviet_total_rooms'`); UAE property `prop-uae-01` (`bedrooms: 2`, `totalRooms: 3`, tenant `roomCountDisplayMode: 'bedrooms'`).
- **Test Data**: Direct PDP render for both listings.
- **Execution Steps**:
  1. Open `prop-am-01` PDP and inspect room spec label.
  2. Open `prop-uae-01` PDP and inspect room spec label.
- **Expected Result**: `prop-am-01` displays `"3 rooms (2 bedrooms)"` / `"3-комн. (2 спальни)"`; `prop-uae-01` displays `"2 Bedrooms"`.
- **Post-conditions**: None.

### TC-REPC-011: PostGIS `bbox` & Relocator Filters Query Correctness
- **Traceability**: `FR-005`, `FR-028`, `T009`, `T027`
- **Tier**: `[Smoke]`
- **Priority**: P1 (High)
- **Type**: Functional
- **Technique**: Equivalence Partitioning
- **Pre-conditions**: Property `p-inside` at `[55.140000, 25.080000]` (`addressRegistrationSupported: true`, `titleDeedStatus: 'issued_clean'`); `p-outside` at `[55.350000, 25.250000]`.
- **Test Data**: `GET /api/catalog/search?tx=sale&bbox=55.10,25.05,55.20,25.12&addressRegistrationSupported=true&titleDeedStatus=issued_clean`.
- **Execution Steps**:
  1. Execute GET request and inspect `items` and `pins`.
- **Expected Result**: `200 OK`; response includes `p-inside` and excludes `p-outside`.
- **Post-conditions**: None.

### TC-REPC-012: PostGIS `Draw on Map` Polygon 7-Point Vertex Boundary & Invalid Geometry Guard
- **Traceability**: `FR-005`, `T027`
- **Tier**: `[Sanity]`
- **Priority**: P1 (High)
- **Type**: Boundary / Negative
- **Technique**: BVA (`BVA-02`: `2, 3, 4, 12, 49, 50, 51` vertices) + Error Guessing (SQLi)
- **Pre-conditions**: `tenant-uae` active.
- **Test Data**: Polygons with `2`, `3`, `50`, `51` vertices; self-intersecting bowtie polygon; SQL injection string `POLYGON((0 0)); DROP TABLE properties;--`.
- **Execution Steps**:
  1. Send `GET /api/catalog/search?tx=sale&polygon=<val>` for each of the 6 payloads.
- **Expected Result**: `3` and `50` vertices return `200 OK`; `2` vertices, `51` vertices, bowtie invalid geometry, and SQLi string all return `400 Bad Request` (`INVALID_POLYGON`) with `properties` table untouched.
- **Post-conditions**: None.

### TC-REPC-013: Map Pin 6-Decimal Rounding, Payload Stripping & Lazy MapLibre Load
- **Traceability**: `FR-006`, `NFR-002`, `T027`, `T029`
- **Tier**: `[Sanity]`
- **Priority**: P1 (High)
- **Type**: Functional / Performance
- **Technique**: Equivalence Partitioning
- **Pre-conditions**: Property stored with coordinates `[55.148912345678, 25.087654987654]` and 4 KB description.
- **Test Data**: `GET /api/catalog/search?tx=sale&mode=pins`.
- **Execution Steps**:
  1. Call pin endpoint and inspect JSON fields and coordinate decimal precision.
  2. Load homepage in Playwright and inspect initial JS requests before scrolling/activating map.
- **Expected Result**: Pin coordinates are `55.148912` and `25.087655` (`<= 6` decimals); `description` and `mediaGallery` keys are absent from pin objects; `maplibre-gl` chunk is dynamically loaded (`ssr: false`) and reads `.pmtiles` from R2 (zero Google Maps/Mapbox tile calls).
- **Post-conditions**: None.

### TC-REPC-014: `urban_agency` Split View Prohibits Vertical Filter Sidebars & Modal Overlays
- **Traceability**: `FR-007`, `T030`
- **Tier**: `[Regression]`
- **Priority**: P2 (Medium)
- **Type**: UI-UX / Negative
- **Technique**: Equivalence Partitioning
- **Pre-conditions**: `tenant-uae` (`profile: 'urban_agency'`).
- **Test Data**: Desktop viewport `1440x900` on `/en/buy/dubai`.
- **Execution Steps**:
  1. Inspect DOM geometry of `[data-testid="catalog-filter-bar"]`, `[data-testid="catalog-list"]`, and `[data-testid="catalog-map"]`.
- **Expected Result**: Filter bar spans horizontally above list/map (`width > height * 4`, `y < list.y && y < map.y`); zero `[data-testid="vertical-filter-sidebar"]`, zero filter modal overlays, zero ad slots interleaved between property cards.
- **Post-conditions**: None.

### TC-REPC-015: PDP Floor Plans Tab & Click-to-Load Matterport/Video Facade
- **Traceability**: `FR-008`, `NFR-002`, `T033`
- **Tier**: `[Sanity]`
- **Priority**: P2 (Medium)
- **Type**: Functional / Performance
- **Technique**: State Transition (Idle Facade → Active Iframe)
- **Pre-conditions**: Property `prop-media-01` has `floorPlans[1]`, `videoUrl`, and `matterportId: "SxQL3iGyoDo"`.
- **Test Data**: Direct load of `/en/property/prop-media-01`.
- **Execution Steps**:
  1. Load PDP and count `<iframe>` elements before any click.
  2. Click `"Load 3D Tour"` button on Matterport facade.
  3. Click `"Floor Plans"` tab.
- **Expected Result**: Step 1 has `0` iframes in DOM and `0` network calls to `my.matterport.com` / `youtube.com`. Step 2 mounts iframe containing `play=0&wh=0`. Step 3 displays floor plan image with explicit `alt` and area label.
- **Post-conditions**: None.

### TC-REPC-016: CountryPack Strategy Isolation — Editing One Region Never Affects Another
- **Traceability**: `FR-009`, `T019`, `T026`
- **Tier**: `[Sanity]`
- **Priority**: P1 (High)
- **Type**: Functional
- **Technique**: Equivalence Partitioning
- **Pre-conditions**: All 6 Wave 1 packs (`UAE`, `CY`, `ES`, `AM`, `TR`, `GE`) registered in `packages/country-packs/src/registry.ts`.
- **Test Data**: Valid Armenia (`AM`) listing without `uaeTrakheesiPermit` or `trTasinmazNo`.
- **Execution Steps**:
  1. Publish valid Armenia listing on `tenant-am` (`marketRegion: 'AM'`).
- **Expected Result**: `200 OK` (`status: 'active'`); UAE/TR/ES validators do NOT fire for `AM` tenant.
- **Post-conditions**: Delete test listing.

### TC-REPC-017: UAE Publish Blocked When Any Mandatory DLD/Trakheesi Field Is Missing
- **Traceability**: `FR-010`, `T020`, `T026`
- **Tier**: `[Smoke]`
- **Priority**: P0 (Critical)
- **Type**: Negative
- **Technique**: Decision Table (`DT-02 R1`) + Error Guessing (whitespace-only permit `"   "`)
- **Pre-conditions**: `tenant-uae` (`marketRegion: 'UAE'`, `ornNumber: "12345"`), agent with `verifiedLicenseId: "BRN-9988"`.
- **Test Data**: 4 separate publish payloads each omitting one required field: (a) `uaeTrakheesiPermit: "   "`, (b) `uaeMadmounQrUrl: ""`, (c) tenant without `ornNumber`, (d) agent without `verifiedLicenseId`.
- **Execution Steps**:
  1. Attempt `POST /api/properties` with `status: 'active'` for each of the 4 cases.
- **Expected Result**: All 4 requests fail with `400 ValidationError` citing the exact missing UAE DLD field and `statuteRef: "DLD Trakheesi"`; `0` active records created.
- **Post-conditions**: Restore tenant `ornNumber` if mutated in isolated fixture.

### TC-REPC-018: UAE Compliant Publish Renders Madmoun QR & Records Circular 02-2026 Consent
- **Traceability**: `FR-010`, `T020`, `T033`, `T037`
- **Tier**: `[Smoke]`
- **Priority**: P0 (Critical)
- **Type**: Functional
- **Technique**: Decision Table (`DT-02 R2`)
- **Pre-conditions**: `tenant-uae` (`ornNumber: "12345"`), agent `BRN-9988`.
- **Test Data**: `uaeTrakheesiPermit: "7117654321"`, `uaeMadmounQrUrl: "https://trakheesi.dubailand.gov.ae/verify/7117654321"`.
- **Execution Steps**:
  1. Publish property with `status: 'active'`.
  2. Open PDP and verify Madmoun QR element + permit number + ORN/BRN text.
  3. Submit tour inquiry on PDP and inspect created `leads.consentArtifact` in PostgreSQL.
- **Expected Result**: Publish succeeds (`200 OK`); PDP renders QR `<img alt="DLD Madmoun Verification QR">` and `"7117654321"`; DB `consent_artifact.inboundEnquiryVerified === true` and `originPageUrl` matches PDP URL.
- **Post-conditions**: Delete test property and lead.

### TC-REPC-019: UAE Closing Cost Calculator 7-Point Boundary Around `AED 500,000` Trustee Tier
- **Traceability**: `FR-010`, `FR-027`, `T020`
- **Tier**: `[Sanity]`
- **Priority**: P1 (High)
- **Type**: Boundary
- **Technique**: BVA (`BVA-02`: `499999`, `500000`, `500001`, `2500000`)
- **Pre-conditions**: `uaePack.calculateClosingCosts` invoked via unit test & PDP calculator.
- **Test Data**: `priceAmount = 499999` vs `500000` vs `500001` (`currency: 'AED'`, `transactionType: 'sale'`, `hasMortgage: true`, `loanAmount: 400000`).
- **Execution Steps**:
  1. Evaluate closing costs at each price point.
- **Expected Result**: At `499,999`: Trustee fee = `AED 2,100` (`2,000 + 5% VAT`). At `500,000` and `500,001`: Trustee fee = `AED 4,200` (`4,000 + 5% VAT`), DLD = `4%`, Title Deed = `250`, Map = `250`, Mortgage Reg = `0.25%` of loan (`1,000` + `290`).
- **Post-conditions**: None.

### TC-REPC-020: Cyprus Publish Blocked Without `cyprusLicenseNo` or `titleDeedStatus`/`cyTitleDeedRef`
- **Traceability**: `FR-011`, `T021`, `T026`
- **Tier**: `[Sanity]`
- **Priority**: P1 (High)
- **Type**: Negative
- **Technique**: Decision Table
- **Pre-conditions**: `tenant-cy` (`marketRegion: 'CY'`).
- **Test Data**: Sale listing with `titleDeedStatus: null` and `cyTitleDeedRef: ""`; second case with `tenant.compliancePackConfig.cyprusLicenseNo: ""`.
- **Execution Steps**:
  1. Attempt to publish sale listing to `status: 'active'` for both cases.
- **Expected Result**: Both rejected with `400 ValidationError` referencing `Cyprus Law 71(I)/2010` / Title Deed requirement.
- **Post-conditions**: None.

### TC-REPC-021: Cyprus Closing Cost Calculator Switches `5%` Reduced VAT vs `19%` Standard VAT vs Resale Transfer Fee
- **Traceability**: `FR-011`, `FR-027`, `T021`, `T033`
- **Tier**: `[Sanity]`
- **Priority**: P1 (High)
- **Type**: Functional / Boundary
- **Technique**: Equivalence Partitioning
- **Pre-conditions**: Cyprus sale listing `priceAmount: 350000`, `currency: 'EUR'`.
- **Test Data**: `cyVatRegime = 'vat_5_eligible'` (5% on first `€350k`), `'vat_19_standard'` (19%), `'resale_transfer_fee'` (progressive 3%/5%/8% with 50% exemption).
- **Execution Steps**:
  1. Compute closing costs for all 3 regimes and verify PDP breakdown + footer `cyprusLicenseNo` badge.
- **Expected Result**: `vat_5_eligible` VAT = `€17,500`; `vat_19_standard` VAT = `€66,500`; `resale_transfer_fee` computes progressive brackets + Stamp Duty accurately; footer renders `cyprusLicenseNo`.
- **Post-conditions**: None.

### TC-REPC-022: Spain `RDL 29/2026` Hard-Blocks Tenant Rental Commission Even on Draft Save
- **Traceability**: `FR-012`, `T022`, `T026`
- **Tier**: `[Smoke]`
- **Priority**: P0 (Critical)
- **Type**: Negative
- **Technique**: Decision Table (`DT-02 R3`)
- **Pre-conditions**: `tenant-es` (`marketRegion: 'ES'`).
- **Test Data**: `{ status: 'off_market', transactionType: 'rent', commissionPayer: 'tenant', priceAmount: 1800, priceCurrency: 'EUR' }`.
- **Execution Steps**:
  1. Send `POST /api/properties` with the payload above.
- **Expected Result**: `400 ValidationError` citing `Spain RDL 29/2026 / Ley 12/2023` (tenant cannot pay long-term rental agency fee); `0` rows inserted even in draft status.
- **Post-conditions**: None.

### TC-REPC-023: Spain Blocks Annulled `NRUA` / Abolished Golden Visa Copy & Missing STR License
- **Traceability**: `FR-012`, `T022`, `T026`
- **Tier**: `[Smoke]`
- **Priority**: P0 (Critical)
- **Type**: Negative / Error Guessing
- **Technique**: Decision Table (`DT-02 R4`) + Error Guessing
- **Pre-conditions**: `tenant-es` (`marketRegion: 'ES'`).
- **Test Data**: (a) Short-term rental with `esRegionalTouristCode: ""`; (b) Sale listing whose description contains `"Guaranteed Spanish Golden Visa"` or `"NRUA registry verified"`.
- **Execution Steps**:
  1. Attempt publish for case (a) and draft/publish save for case (b).
- **Expected Result**: Both rejected with `400 ValidationError` citing `Sentencia 620/2026` / `Organic Law 1/2025` / regional `VUT/HUT/VFT` requirement.
- **Post-conditions**: None.

### TC-REPC-024: Spain Closing Cost Calculator (`ITP` by Region vs `10% IVA + AJD`) & `CEE` Display
- **Traceability**: `FR-012`, `FR-027`, `T022`, `T033`
- **Tier**: `[Sanity]`
- **Priority**: P1 (High)
- **Type**: Functional
- **Technique**: Equivalence Partitioning
- **Pre-conditions**: Spain resale listing (`€400,000`, `esAutonomousCommunity: 'valencia'`, `ITP 10%`, `esEnergyCertRating: 'B'`) and new-build (`€400,000`, `IVA 10% + AJD 1.5%`).
- **Test Data**: Both PDP calculations.
- **Execution Steps**:
  1. Calculate closing costs for Valencia resale (`€400,000`) and Madrid resale (`ITP 6%`, `€400,000`) and New Build (`€400,000`).
- **Expected Result**: Valencia ITP = `€40,000`; Madrid ITP = `€24,000`; New Build = `€40,000 IVA + €6,000 AJD`; PDP renders `CEE: B` badge.
- **Post-conditions**: None.

### TC-REPC-025: Turkey EİDS v2.3 Pre-Publish Blocker & Expiry Date Boundary
- **Traceability**: `FR-013`, `T024`, `T026`
- **Tier**: `[Smoke]`
- **Priority**: P0 (Critical)
- **Type**: Negative / Boundary
- **Technique**: Decision Table (`DT-02 R5`) + BVA (`BVA-03`: yesterday / today / tomorrow)
- **Pre-conditions**: `tenant-tr` (`marketRegion: 'TR'`, `yetkiBelgesiNo: "3401234"`).
- **Test Data**: (a) `trEidsVerified: false`, (b) `trTasinmazNo: ""`, (c) `trEidsVerified: true, trEidsExpiryDate: "2026-12-10"` (yesterday), (d) `trEidsExpiryDate: "2026-12-12"` (tomorrow, valid).
- **Execution Steps**:
  1. Attempt `status: 'active'` publish for (a), (b), (c), and (d).
- **Expected Result**: (a), (b), (c) fail with `400 ValidationError` citing EİDS v2.3; (d) succeeds (`200 OK`).
- **Post-conditions**: Delete test listing (d).

### TC-REPC-026: Turkey Statutory Commission Cap Enforcement (`4%+20% KDV` Sale / `1 mo+20% KDV` Rent)
- **Traceability**: `FR-013`, `T024`
- **Tier**: `[Sanity]`
- **Priority**: P1 (High)
- **Type**: Boundary / Negative
- **Technique**: BVA (`4%` allowed vs `4.5%` blocked)
- **Pre-conditions**: `tenant-tr` (`marketRegion: 'TR'`).
- **Test Data**: Sale listing with numeric commission rate `4.5%`; valid listing with `4%`.
- **Execution Steps**:
  1. Save sale listing declaring `commissionRatePercent: 4.5` vs `4.0`.
- **Expected Result**: `4.5%` rejected (`400 ValidationError`); `4.0%` accepted and PDP renders statutory `4% + 20% KDV` disclosure + `Tapuda Güvenli Ödeme Sistemi` notice.
- **Post-conditions**: Delete valid test listing.

### TC-REPC-027: Turkey Tapu Harcı `4%` Calculator, `closed_district` Disclaimer & KVKK Consent Gate
- **Traceability**: `FR-013`, `FR-027`, `FR-034`, `T024`, `T033`, `T046`
- **Tier**: `[Sanity]`
- **Priority**: P1 (High)
- **Type**: Functional / Compliance
- **Technique**: Equivalence Partitioning
- **Pre-conditions**: Turkey listing `prop-tr-01` (`priceAmount: 250000`, `priceCurrency: 'USD'`, `trTapuType: 'kat_mulkiyeti'`, `trIskanStatus: 'issued'`, `trClosedDistrictForIkamet: true`).
- **Test Data**: Fresh browser session (no KVKK consent cookie).
- **Execution Steps**:
  1. Open `prop-tr-01` PDP and inspect network requests, Closing Cost panel, and Ikamet badge.
- **Expected Result**: `0` GA4/Meta scripts fire before KVKK consent click; Closing Cost shows `4%` Tapu Harcı (`$10,000`) + Döner Sermaye + SPK appraisal; PDP prominently renders `"Closed district for new Ikamet"` warning with `lastCheckedDate` and non-guarantee disclaimer.
- **Post-conditions**: None.

### TC-REPC-028: Armenia E-Cadastre Link, AMD/USD Dual Currency & Notary/Cadastre Calculator
- **Traceability**: `FR-013a`, `FR-026`, `FR-027`, `T023`, `T033`
- **Tier**: `[Sanity]`
- **Priority**: P1 (High)
- **Type**: Functional
- **Technique**: Equivalence Partitioning
- **Pre-conditions**: `tenant-am` (`marketRegion: 'AM'`, `armeniaCertNo: "AM-RE-2026-09"`, `defaultCurrency: 'USD'`, `enabledCurrencies: ['USD','AMD']`); property `prop-am-01` (`cadastralCode: "01-006-0142-0018"`, `priceAmount: 185000`).
- **Test Data**: PDP load + currency toggle `USD → AMD`.
- **Execution Steps**:
  1. Open `prop-am-01` PDP, verify E-Cadastre verification button URL, agency badge, Closing Cost panel, and toggle currency to `AMD`.
- **Expected Result**: Link points to `https://e-cadastre.am/...` (`rel="noopener noreferrer"`), badge displays `AM-RE-2026-09`, Closing Cost shows Cadastre state fee + notary fee + annual property tax note, and price converts cleanly to `AMD`.
- **Post-conditions**: None.

### TC-REPC-029: Georgia NAPR Extract Link & `frameCondition` Rendering
- **Traceability**: `FR-013b`, `FR-026`, `T025`, `T033`
- **Tier**: `[Sanity]`
- **Priority**: P1 (High)
- **Type**: Functional
- **Technique**: Equivalence Partitioning
- **Pre-conditions**: `tenant-ge` (`marketRegion: 'GE'`); property `prop-ge-01` (`cadastralCode: "01.15.05.062.015.01.501"`, `frameCondition: 'white_frame'`, `ownershipQuotaType: 'freehold_foreign'`).
- **Test Data**: Direct load of `prop-ge-01` PDP.
- **Execution Steps**:
  1. Open PDP and inspect Trust & Cadastre panel.
- **Expected Result**: Displays cadastral code `01.15.05.062.015.01.501`, 1-click HTTPS button to `napr.gov.ge`, `"White Frame"` finish badge, and `lastVerifiedAt` date.
- **Post-conditions**: None.

### TC-REPC-030: Georgia Foreign Land `non_agricultural_verified` Guard & `0%` Transfer Tax Calculator
- **Traceability**: `FR-013b`, `FR-027`, `FR-028`, `T025`
- **Tier**: `[Sanity]`
- **Priority**: P1 (High)
- **Type**: Negative / Functional
- **Technique**: Decision Table
- **Pre-conditions**: `tenant-ge` (`marketRegion: 'GE'`).
- **Test Data**: (a) `propertyType: 'land'`, `ownershipQuotaType: 'freehold_foreign'` (not `non_agricultural_verified`); (b) `propertyType: 'apartment'`, `priceAmount: 120000`, `priceCurrency: 'USD'`.
- **Execution Steps**:
  1. Attempt publish of (a) to `status: 'active'`.
  2. Calculate closing costs for (b).
- **Expected Result**: (a) rejected with `400 ValidationError` requiring `non_agricultural_verified` status for foreign land sales in Georgia; (b) shows `0%` transfer tax + `150–200 GEL` NAPR fee + notary/translation estimate + `USD`/`GEL` toggle.
- **Post-conditions**: None.

### TC-REPC-031: Wave 2 Schema Stubs (`ME`/`TH`/`UK`/`US`) & Universal Anti-Nominee Text Guard
- **Traceability**: `FR-014`, `FR-015`, `FR-016`, `FR-017`, `T014`, `T019`, `T026`
- **Tier**: `[Regression]`
- **Priority**: P2 (Medium)
- **Type**: Negative / Regression
- **Technique**: Error Guessing
- **Pre-conditions**: Any Wave 1 tenant (`tenant-uae`).
- **Test Data**: Property description containing `"Thai nominee company freehold land ownership"`.
- **Execution Steps**:
  1. Attempt to save property with banned nominee-land claim; verify Wave 2 reserved nullable columns exist cleanly in Postgres schema.
- **Expected Result**: Universal compliance guard rejects nominee-land promotion (`400 ValidationError`); Wave 2 columns remain nullable without impacting Wave 1 saves.
- **Post-conditions**: None.

### TC-REPC-032: `submitLeadAction` 7-Point BVA on `contactName` & Immutable `consentArtifact`
- **Traceability**: `FR-018`, `T015`, `T037`
- **Tier**: `[Smoke]`
- **Priority**: P0 (Critical)
- **Type**: Boundary / Security
- **Technique**: BVA (`BVA-01`: `1, 2, 3, 32, 119, 120, 121` chars) + Error Guessing (mutation attempt)
- **Pre-conditions**: Valid Turnstile test key; `tenant-uae`.
- **Test Data**: `contactName` strings of length `1` (`"A"`), `2` (`"Al"`), `3` (`"Ali"`), `32`, `119`, `120`, `121` chars; email `lead@example.com`, valid `disclosureVersionId`.
- **Execution Steps**:
  1. Submit `submitLeadAction` for all 7 lengths.
  2. Attempt `PATCH /api/leads/<createdId>` modifying `consentArtifact.inboundEnquiryVerified = false`.
- **Expected Result**: Lengths `2, 3, 32, 119, 120` return `{ ok: true }` with server-hashed `exactDisclosureTextHash` (64-char SHA-256) and `inboundEnquiryVerified: true`; lengths `1` and `121` return Zod `400`; Step 2 `PATCH` is rejected (`403`/`400`) and `consentArtifact` remains immutable.
- **Post-conditions**: Clean up test leads (via super-admin test helper).

### TC-REPC-033: Lead Capture Honeypot & Failed Cloudflare Turnstile Rejection
- **Traceability**: `FR-018`, `T036`, `T037`
- **Tier**: `[Smoke]`
- **Priority**: P0 (Critical)
- **Type**: Security / Negative
- **Technique**: Decision Table (`DT-03 R1, R3`)
- **Pre-conditions**: `tenant-uae`, count of `leads` recorded (`N`).
- **Test Data**: (a) `honeypot: "http://spam.bot"`, valid Turnstile; (b) `honeypot: ""`, `turnstileToken: "INVALID_TOKEN_000"`.
- **Execution Steps**:
  1. Invoke `submitLeadAction` for (a) and (b).
- **Expected Result**: Both return error (`400`), `leads` row count stays `N` (`0` inserted), and `0` jobs added to `crm-outbox`.
- **Post-conditions**: None.

### TC-REPC-034: Lead Capture Redis Sliding-Window Rate Limit 7-Point Boundary (`5 / 10 min`)
- **Traceability**: `FR-018`, `T036`, `T037`
- **Tier**: `[Sanity]`
- **Priority**: P0 (Critical)
- **Type**: Boundary / Security
- **Technique**: BVA (`BVA-01`: requests `1..5` allowed, `6th` rejected)
- **Pre-conditions**: Fresh client IP `203.0.113.42` in Redis rate-limit bucket.
- **Test Data**: 6 sequential valid `submitLeadAction` calls from `203.0.113.42`.
- **Execution Steps**:
  1. Execute calls #1 through #6 within 60 seconds.
- **Expected Result**: Calls #1–#5 succeed (`200 { ok: true }`); call #6 fails with `429 Too Many Requests` (`RATE_LIMITED`) and writes `0` rows.
- **Post-conditions**: Flush test IP key from Redis; clean up 5 test leads.

### TC-REPC-035: Zero-Lead-Drop Outbox Durability During Simulated 6-Hour CRM Outage
- **Traceability**: `FR-018`, `FR-021`, `NFR-005`, `T040`, `T050`
- **Tier**: `[Smoke]`
- **Priority**: P0 (Critical)
- **Type**: Reliability / Negative
- **Technique**: State Transition (`ST-02`) + Decision Table (`DT-03 R5`)
- **Pre-conditions**: Tenant CRM points to controllable mock server returning `503 Service Unavailable`.
- **Test Data**: 25 distinct tour inquiries submitted across 3 simulated outage intervals.
- **Execution Steps**:
  1. Submit 25 leads while mock CRM returns `503`.
  2. Verify Postgres `leads` count and `crmSyncStatus` (`pending`/`failed`) + operator alert triggered after simulated `> 30 min` threshold.
  3. Switch mock CRM to `200 OK` and advance job queue retry clock.
- **Expected Result**: `0` of 25 leads lost; all 25 transition to `crmSyncStatus: 'synced'` with non-null `crmExternalId`; mock CRM receives exactly 25 unique leads (no dropped records).
- **Post-conditions**: Clean up 25 test leads.

### TC-REPC-036: Corporate Telegram Bot Deep-Link Capture & Anti-Phishing Filter
- **Traceability**: `FR-019`, `FR-020`, `T038`
- **Tier**: `[Smoke]`
- **Priority**: P1 (High)
- **Type**: Functional / Security
- **Technique**: Error Guessing
- **Pre-conditions**: `tenant-uae` (`telegramBotUsername: "DubaiPrimeBot"`), valid `X-Telegram-Bot-Api-Secret-Token`.
- **Test Data**: (a) `POST /api/leads/messenger-click` `{ channel: "telegram", propertyId: "<id>" }`; (b) Telegram webhook `/start prop_<id>_utm_loom`; (c) Webhook with wrong secret token; (d) Bot response template containing `"https://pay.evil.com/deposit"`.
- **Execution Steps**:
  1. Execute (a), (b), (c), and unit-test (d) through bot message sanitizer.
- **Expected Result**: (a) logs `telegram_click` lead (`inboundEnquiryVerified: true`) and returns `https://t.me/DubaiPrimeBot?start=prop_<id>_utm_...`; (b) updates lead & enqueues `crm-outbox`; (c) returns `401 Unauthorized`; (d) static anti-phishing filter throws/blocks any external payment or deposit link.
- **Post-conditions**: Clean up test lead.

### TC-REPC-037: Follow Up Boss Adapter Headers, HMAC-SHA256 Webhook & `STOP` Opt-Out Sync
- **Traceability**: `FR-017`, `FR-021`, `FR-022`, `T035`, `T039`
- **Tier**: `[Sanity]`
- **Priority**: P1 (High)
- **Type**: Integration / Security
- **Technique**: Error Guessing (forged HMAC signature)
- **Pre-conditions**: `private-clients` record `optout@test.com` (`smsOptOut: false`).
- **Test Data**: (a) Outbox push to mock FUB server; (b) `POST /api/webhooks/fub` with invalid `FUB-Signature`; (c) Valid HMAC-SHA256 signed `STOP` opt-out event for `optout@test.com`.
- **Execution Steps**:
  1. Inspect outbound request headers to mock FUB `POST /v1/events`.
  2. Send (b) and (c) to `/api/webhooks/fub`.
- **Expected Result**: Step 1 sends `X-System` and `X-System-Key` headers strictly to `/v1/events`; (b) returns `401 Unauthorized`; (c) returns `200 OK` in `< 500ms` (`<< 10s`) and sets `smsOptOut: true` in DB.
- **Post-conditions**: Reset `optout@test.com`.

### TC-REPC-038: Bitrix24, Kommo & Generic Signed Webhook Outbox Payloads
- **Traceability**: `FR-022`, `T035`
- **Tier**: `[Sanity]`
- **Priority**: P1 (High)
- **Type**: Integration
- **Technique**: Equivalence Partitioning
- **Pre-conditions**: Mock receivers for Bitrix24 (`crm.lead.add.json`), Kommo (`/api/v4/leads/complex`), and Generic Webhook.
- **Test Data**: Lead with UTM `{ utm_source: "loom", utm_campaign: "dubai_q4" }` and `consentArtifact`.
- **Execution Steps**:
  1. Dispatch lead via each of the 3 adapters and verify payload schema & HMAC signature (`X-RE-Signature`).
- **Expected Result**: Bitrix24 receives `UTM_SOURCE` + consent summary in `COMMENTS`; Kommo receives valid v4 complex payload with Bearer token; Generic Webhook validates `X-RE-Signature: sha256=<hmac>`.
- **Post-conditions**: None.

### TC-REPC-039: Feed Ingestion Idempotent Upsert & 24h Stale Listing Archival
- **Traceability**: `FR-023`, `T042`, `T043`
- **Tier**: `[Sanity]`
- **Priority**: P1 (High)
- **Type**: Functional / State Transition
- **Technique**: State Transition
- **Pre-conditions**: Mock Kyero v3.9.1 XML feed containing `ext-001` and `ext-002`.
- **Test Data**: Run 1: `[ext-001 (€300k), ext-002 (€450k)]`; Run 2: `[ext-001 (€290k)]` (`ext-002` removed, clock `+25h`).
- **Execution Steps**:
  1. Execute `feed-ingest` job for Run 1 twice (verify idempotency).
  2. Execute `feed-ingest` job for Run 2 after `25h` simulated staleness.
- **Expected Result**: After duplicate Run 1, exactly `2` properties exist (unique `(tenant_id, external_source, external_id)` prevents duplicates); after Run 2, `ext-001` updates to `€290k` and `ext-002` transitions out of `active`.
- **Post-conditions**: Delete test ingested properties.

### TC-REPC-040: Atomic Outbound Feeds Serve Valid XML/JSON for All 6 Wave 1 Formats
- **Traceability**: `FR-024`, `T042`, `T043`
- **Tier**: `[Smoke]`
- **Priority**: P0 (Critical)
- **Type**: Functional
- **Technique**: Decision Table (`DT-04 R1`)
- **Pre-conditions**: Active public listings seeded across `tenant-uae`, `tenant-cy`, `tenant-es`, `tenant-am`, `tenant-tr`, `tenant-ge`.
- **Test Data**: `GET /api/feeds/tenant-uae/bayut.xml`, `propertyfinder.xml`; `tenant-cy/kyero-v3.9.1.xml`; `tenant-es/idealista.json`; `tenant-am/generic-regional.xml`; `tenant-tr/generic-regional.xml`; `tenant-ge/generic-regional.json`.
- **Execution Steps**:
  1. Trigger `feed-publish` job and `GET` each endpoint.
- **Expected Result**: All return `200 OK` with `ETag`, valid XSD/JSON Schema conformance, `0` `private_client` listings, and `0` `expired`/`off_market` listings.
- **Post-conditions**: None.

### TC-REPC-041: Malformed XML Feed Triggers Atomic Rollback — Previous Live Feed Untouched
- **Traceability**: `FR-024`, `T042`, `T050`
- **Tier**: `[Smoke]`
- **Priority**: P0 (Critical)
- **Type**: Negative / Reliability
- **Technique**: Decision Table (`DT-04 R2`) + State Transition (`ST-03`)
- **Pre-conditions**: `tenant-uae/bayut.xml` currently live at `v1` (`ETag: "v1-valid"`, 10 listings).
- **Test Data**: Inject validator failure (mock corrupted XML missing required `<Property_Ref_No>`).
- **Execution Steps**:
  1. Run `feed-publish` job with corrupted candidate payload.
  2. Fetch `GET /api/feeds/tenant-uae/bayut.xml`.
- **Expected Result**: Publish job logs validation error & triggers operator alert; `GET /api/feeds/tenant-uae/bayut.xml` still returns `200 OK` with exact `v1` payload (`10` listings intact, `ETag: "v1-valid"`).
- **Post-conditions**: Remove injected fault.

### TC-REPC-042: Outbound Feed Escapes Special XML Characters & Rejects Disabled Tenant Formats
- **Traceability**: `FR-024`, `T042`, `T043`
- **Tier**: `[Regression]`
- **Priority**: P1 (High)
- **Type**: Negative / Security
- **Technique**: Error Guessing (`EC-04`)
- **Pre-conditions**: `tenant-es` listing title contains `Villa "Sol & Mar" ]]> <script>alert(1)</script>`.
- **Test Data**: `GET /api/feeds/tenant-es/kyero-v3.9.1.xml` and `GET /api/feeds/tenant-es/bayut.xml` (disabled for Spain).
- **Execution Steps**:
  1. Publish and fetch both URLs.
- **Expected Result**: `kyero-v3.9.1.xml` parses cleanly with properly escaped entities/CDATA (`200 OK`); `tenant-es/bayut.xml` returns `404 Not Found`.
- **Post-conditions**: Delete test listing.

### TC-REPC-043: Daily Freshness Auto-Expiry Job 7-Point Age Boundary (`45d` & UAE Rent `30d`)
- **Traceability**: `FR-025`, `T043`
- **Tier**: `[Sanity]`
- **Priority**: P1 (High)
- **Type**: Boundary / State Transition
- **Technique**: BVA (`BVA-03`: `44d23h`, `45d00h`, `45d01m`; UAE rent `29d23h`, `30d01m`) + State Transition (`ST-01`)
- **Pre-conditions**: 5 active listings with exact `lastVerifiedAt` timestamps matching the boundaries above.
- **Test Data**: Trigger `listing-expiry` job at fixed reference clock `2026-12-11T12:00:00Z`.
- **Execution Steps**:
  1. Run `listing-expiry` job and query `status` for all 5 properties.
- **Expected Result**: Listings at `44d23h`, `45d00h`, and `29d23h` stay `active`; listings at `45d01m` and `30d01m` transition to `expired` and disappear from public catalog and outbound feeds.
- **Post-conditions**: Delete test listings.

### TC-REPC-044: Multilingual Graceful Fallback When Active Locale Translation Is Missing
- **Traceability**: `FR-029`, `T017`, `T028`
- **Tier**: `[Regression]`
- **Priority**: P2 (Medium)
- **Type**: Functional / UI-UX
- **Technique**: Equivalence Partitioning
- **Pre-conditions**: `tenant-cy` (`defaultLocale: 'en'`, `enabledLocales: ['en','ru','el']`); listing `prop-fb-01` has `en` title/description only (`ru` empty).
- **Test Data**: Visit `/ru/property/prop-fb-01`.
- **Execution Steps**:
  1. Open `/ru/property/prop-fb-01` and inspect content and fallback label.
- **Expected Result**: Page renders `200 OK` with English title/description (never blank/empty) plus a subtle inline badge indicating original language (`EN`).
- **Post-conditions**: None.

### TC-REPC-045: Canonical Faceted Routing & Honest Server-Side `HTTP 404` on Empty Facets
- **Traceability**: `FR-030`, `FR-031`, `T032`, `T044`, `T053`
- **Tier**: `[Smoke]`
- **Priority**: P1 (High)
- **Type**: Functional / Negative
- **Technique**: Equivalence Partitioning + Boundary (pagination `page=totalPages+1`)
- **Pre-conditions**: `tenant-uae` has `2` pages of active Dubai Marina apartments (`limit=24`), `0` Dubai Marina ski chalets.
- **Test Data**: (a) `/en/buy/dubai/dubai-marina/apartment`; (b) `/en/buy/dubai/dubai-marina/apartment?sort=price_asc`; (c) `/en/buy/dubai/dubai-marina/commercial` (empty); (d) `/en/buy/dubai/dubai-marina/apartment?page=3` (out of range); (e) `/en/buy/nonexistent-city`.
- **Execution Steps**:
  1. Issue `curl -i` (without following redirects) for (a)–(e).
- **Expected Result**: (a) `200 OK` with self `<link rel="canonical">`; (b) `200 OK` with `<link rel="canonical">` pointing to `/en/buy/dubai/dubai-marina/apartment`; (c), (d), (e) all return **`HTTP/1.1 404 Not Found`** directly on their own URL (zero `301`/`302` redirect to `/404`).
- **Post-conditions**: None.

### TC-REPC-046: Server-Rendered JSON-LD Graph for Non-JS AI Crawlers (Zero `AggregateRating`)
- **Traceability**: `FR-032`, `T044`
- **Tier**: `[Sanity]`
- **Priority**: P2 (Medium)
- **Type**: Functional / SEO
- **Technique**: Equivalence Partitioning
- **Pre-conditions**: Active listing `prop-seo-01` (`priceAmount: 1500000`, `priceCurrency: 'AED'`, `status: 'active'`).
- **Test Data**: `curl -s -A "GPTBot/1.0" https://uae.staging.local/en/property/prop-seo-01`.
- **Execution Steps**:
  1. Fetch raw SSR HTML without executing JS; parse all `<script type="application/ld+json">` blocks.
- **Expected Result**: Initial HTML contains listing price, specs, compliance text, and valid JSON-LD nodes for `RealEstateAgent` (consistent `@id`), `Person`, `BreadcrumbList`, and `RealEstateListing` → `Offer` (`priceCurrency: "AED"`, `availability: "https://schema.org/InStock"`); `0` occurrences of `AggregateRating` or `FAQPage`.
- **Post-conditions**: None.

### TC-REPC-047: Distributed Redis Cache Invalidation Across 2 Next.js Replicas (`< 2s`)
- **Traceability**: `FR-033`, `NFR-008`, `T045`, `T053`
- **Tier**: `[Sanity]`
- **Priority**: P1 (High)
- **Type**: Reliability / Performance
- **Technique**: State Transition
- **Pre-conditions**: 2 standalone Next.js replicas (`Replica A :3001`, `Replica B :3002`) connected to shared Redis (`cacheMaxMemorySize: 0`). Listing `prop-cache-01` price = `AED 2,000,000`.
- **Test Data**: Update `prop-cache-01` price to `AED 1,850,000` via Payload Admin on Replica A.
- **Execution Steps**:
  1. Warm cache on both Replica A and Replica B (`GET /en/property/prop-cache-01` → `2,000,000`).
  2. Save price `1,850,000` on Replica A; start timer `t0`.
  3. Poll Replica B every `250ms` until HTML shows `1,850,000`.
- **Expected Result**: Replica B serves `1,850,000` in `< 2000ms` (with zero stale `2,000,000` responses after invalidation).
- **Post-conditions**: Restore price to `2,000,000`.

### TC-REPC-048: GDPR/CPRA/KVKK Analytics Gate & DSR Erasure Retaining Anonymized Legal Hashes
- **Traceability**: `FR-034`, `T046`
- **Tier**: `[Sanity]`
- **Priority**: P1 (High)
- **Type**: Security / Compliance
- **Technique**: State Transition
- **Pre-conditions**: `tenant-es` (`requiresConsentGateForAnalytics: true`); lead exists for `maria.dsr@example.com` (`phoneE164: "+34600111222"`, `exactDisclosureTextHash: "<sha256>"`).
- **Test Data**: `POST /api/admin/gdpr-dsr` `{ action: "export", subjectEmail: "maria.dsr@example.com" }` followed by `{ action: "erase", subjectEmail: "maria.dsr@example.com" }`.
- **Execution Steps**:
  1. Visit `/en` anonymously; confirm `0` GA4/Meta/CallRail network requests before accepting consent banner.
  2. Call DSR `export` as Tenant Privacy Officer and verify JSON contains Maria's records.
  3. Call DSR `erase` and query Postgres `leads` row.
- **Expected Result**: Step 1 fires `0` tracking requests until consent; Step 2 exports complete PII; Step 3 scrubs `contact_name`, `email`, `phone_e164`, `ip`, `user_agent` (`anonymized_at` populated) while preserving `exactDisclosureTextHash`, `inboundEnquiryVerified`, and `timestamp`.
- **Post-conditions**: Clean up anonymized test row.

### TC-REPC-049: PR `#19332` / Issue `#16729` PostGIS `point` Field Draft & Version Update Guard
- **Traceability**: `FR-035`, `NFR-007`, `T004`, `T014`, `T052`
- **Tier**: `[Smoke]`
- **Priority**: P0 (Critical)
- **Type**: Regression / Database
- **Technique**: State Transition (`ST-01` + Versioning)
- **Pre-conditions**: `payload >= 3.95.0`; `properties` has `versions: { drafts: true }` and `location` (`type: 'point'`).
- **Test Data**: Initial coordinates `[55.140000, 25.080000]` → updated coordinates `[55.145500, 25.084400]`.
- **Execution Steps**:
  1. Create and publish property `prop-point-guard` at `[55.140000, 25.080000]`.
  2. Edit `location` to `[55.145500, 25.084400]` and save as a new **Draft** version.
  3. Publish the new draft version and verify `_properties_v` table and `/api/catalog/search` coordinates.
- **Expected Result**: Zero PostgreSQL `ST_GeomFromText`/geometry cast errors on `_v` version insert; published coordinates equal `[55.1455, 25.0844]`; version history contains both snapshots.
- **Post-conditions**: Delete `prop-point-guard`.

### TC-REPC-050: Security Baseline — `pnpm audit`, Zero `NEXT_PUBLIC_` Secrets & `push: false` Migration Safety
- **Traceability**: `FR-035`, `NFR-007`, `NFR-009`, `T002`, `T005`, `T006`
- **Tier**: `[Smoke]`
- **Priority**: P0 (Critical)
- **Type**: Security / Infrastructure
- **Technique**: Error Guessing
- **Pre-conditions**: Built standalone production artifact (`apps/web/.next/standalone`).
- **Test Data**: Scan client bundle `.next/static/` for secret env names (`TURNSTILE_SECRET_KEY`, `TELEGRAM_BOT_TOKEN`, `DATABASE_URL`, `CRM_SECRET`, `R2_SECRET_ACCESS_KEY`); inspect `spatial_ref_sys` before & after `entrypoint.sh`.
- **Execution Steps**:
  1. Run `pnpm audit --audit-level=high`.
  2. Grep `.next/static/` for banned secret keys and confirm `@payloadcms/plugin-form-builder` is absent from `package.json`.
  3. Run `apps/web/entrypoint.sh` against PostGIS DB and verify `SELECT count(*) FROM spatial_ref_sys`.
- **Expected Result**: `0` critical/high CVEs; `0` secret occurrences in client JS; `plugin-form-builder` absent; `spatial_ref_sys` intact (`> 8000` SRID rows).
- **Post-conditions**: None.

### TC-REPC-051: Zero Lock-In Tenant Export CLI Produces Clean Isolated Portable Bundle
- **Traceability**: `FR-036`, `NFR-009`, `T047`, `T056`
- **Tier**: `[Regression]`
- **Priority**: P1 (High)
- **Type**: Functional / Security (Isolation)
- **Technique**: Equivalence Partitioning
- **Pre-conditions**: Staging DB contains 6 seeded tenants (`tenant-uae`, `tenant-cy`, `tenant-es`, `tenant-am`, `tenant-tr`, `tenant-ge`).
- **Test Data**: `pnpm tsx scripts/export-tenant.ts --tenant-slug tenant-uae --output /tmp/export-uae`.
- **Execution Steps**:
  1. Execute CLI export for `tenant-uae`.
  2. Inspect SQL dump for UUIDs belonging to any of the other 5 tenants.
  3. Restore dump into a clean standalone Docker Postgres container and compare property, lead, and media counts.
- **Expected Result**: Exit code `0`; `0` rows from the other 5 tenants present in SQL dump; restored standalone instance boots with 100% parity on `tenant-uae` properties, media files, and `consentArtifact` hashes.
- **Post-conditions**: Remove `/tmp/export-uae` and temporary restore container.
