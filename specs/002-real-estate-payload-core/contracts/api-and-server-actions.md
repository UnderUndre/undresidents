# API & Server Actions Contract: `real-estate-payload-core`

- **Feature**: `001-real-estate-payload-core`
- **Transport**: Next.js 16 App Router Route Handlers (`/api/*`) + Typed Server Actions (`Zod` validated)
- **Auth & Tenant Isolation**: Resolved server-side via middleware (`Host` → `tenants.domains[]`, or signed `re_demo_tenant` cookie ONLY when `demoMode === true`). Never trust client-supplied `tenantId`.

---

## 1. PostGIS Catalog & Map Pin Search

### `GET /api/catalog/search`
Executes spatial (`bbox` or GeoJSON polygon via `ST_Within`) and faceted filters against PostgreSQL/PostGIS (`NFR-004: p95 <= 80ms @ 100k rows`).

**Query Parameters (Zod validated)**:
- `locale`: `'en' | 'ru' | 'ar' | 'el' | 'es' | 'hy' | 'tr' | 'ka'` (default tenant `defaultLocale`)
- `tx`: `'sale' | 'rent'`
- `bbox`: `minLng,minLat,maxLng,maxLat` (WGS84, validated bounds)
- `polygon`: optional URL-encoded GeoJSON Polygon ring (max 50 vertices; sanitized & checked with `ST_IsValid`)
- `priceMin`, `priceMax`: numeric (in tenant canonical currency)
- `bedroomsMin`, `totalRoomsMin`: integer
- `propertyType`: enum
- `titleDeedStatus`, `ownershipQuotaType`: enum
- `addressRegistrationSupported`, `officialContractAvailable`: boolean
- `sort`: `'newest' | 'price_asc' | 'price_desc' | 'area_desc'`
- `page`: integer `>= 1`, `limit`: `1..48` (default `24`)
- `mode`: `'cards' | 'pins' | 'both'`

**Response (`200 OK`)**:
```json
{
  "totalDocs": 142,
  "page": 1,
  "totalPages": 6,
  "pins": [
    {
      "id": "uuid",
      "slug": "marina-gate-2br-sea-view",
      "lng": 55.148912,
      "lat": 25.087654,
      "priceAmount": 3250000,
      "priceCurrency": "AED",
      "priceDisplayMode": "exact",
      "bedrooms": 2,
      "totalRooms": 3,
      "interiorAreaSqm": 128.5
    }
  ],
  "items": [
    {
      "id": "uuid",
      "listingKey": "DXB-2026-0412",
      "slug": "marina-gate-2br-sea-view",
      "title": "2BR Waterfront Residence, Marina Gate",
      "priceAmount": 3250000,
      "priceCurrency": "AED",
      "priceDisplayMode": "exact",
      "bedrooms": 2,
      "totalRooms": 3,
      "bathroomsFull": 2,
      "bathroomsPartial": 1,
      "interiorAreaSqm": 128.5,
      "heroImage": { "url": "https://r2.../640w.avif", "alt": "...", "width": 640, "height": 426 },
      "trustBadges": {
        "titleDeedStatus": "issued_clean",
        "lastVerifiedAt": "2026-12-10T09:00:00Z",
        "hasRegistryLink": true,
        "commissionPayer": "buyer"
      }
    }
  ]
}
```
- **Invariants**:
  - Pin coordinates MUST be rounded to `6` decimal places (`~1 cm`) and stripped of heavy text/gallery payloads (`FR-006`).
  - `visibility === 'private_client'` rows are strictly excluded unless authenticated `private-clients` session has `ndaApproved === true`.

---

## 2. Transactional Lead Capture (Server Action)

### `submitLeadAction(input: SubmitLeadInput): Promise<SubmitLeadResult>`
Replaces `@payloadcms/plugin-form-builder` (`FR-018`).

**Zod Input Schema**:
```ts
{
  type: 'tour_request' | 'private_consultation' | 'valuation' | 'callback',
  contactName: string,          // 2..120 chars
  email?: string,               // valid email (required if phoneE164 absent)
  phoneE164?: string,           // E.164 regex (required if email absent)
  preferredTime?: string,       // ISO or slot string
  message?: string,             // max 1500 chars
  propertyId?: string,          // UUID
  agentId?: string,             // UUID
  originPageUrl: string,        // validated same-origin HTTPS URL
  utmParams?: Record<string, string>,
  disclosureVersionId: string,  // maps server-side to exact disclosure copy
  tcpaWrittenConsent: boolean,
  gdprMarketingConsent: boolean,
  turnstileToken: string,       // verified server-side against Cloudflare
  honeypot?: string             // MUST be empty string
}
```

**Server Execution Pipeline**:
1. Reject if `honeypot` non-empty (`400` silent discard).
2. Enforce Redis sliding-window rate limit (`5 req / 10 min / IP + tenant`).
3. Verify `turnstileToken` via Cloudflare siteverify (`process.env.TURNSTILE_SECRET_KEY`).
4. Compute `exactDisclosureTextHash = sha256(serverDisclosureText)`.
5. Insert row into `leads` with immutable `consentArtifact` (`ip`, `userAgent`, `timestamp`, `exactDisclosureTextHash`, `tcpaWrittenConsent`, `gdprMarketingConsent`, `inboundEnquiryVerified: true`, `originPageUrl`) and `crmSyncStatus: 'pending'`.
6. Return `{ ok: true, leadId }` ONLY after Postgres commit; `leads.afterChange` enqueues `payload-jobs` (`queue: 'crm-outbox'`).

---

## 3. Corporate Messenger & Telegram Bot Funnel

### `POST /api/leads/messenger-click`
Records click intent before opening `https://t.me/<agency_bot>?start=prop_<id>_utm_<src>`, WhatsApp E.164, or Viber (`FR-019`).
- **Payload**: `{ channel: 'telegram' | 'whatsapp' | 'viber', propertyId?: uuid, agentId?: uuid, originPageUrl: string, utmParams?: Record<string, string> }`
- **Action**: Inserts `leads` row (`type: '${channel}_click'`, `consentArtifact.inboundEnquiryVerified: true`) and returns canonical corporate deep link.

### `POST /api/webhooks/telegram/[tenantSlug]`
Receives Telegram Bot API updates verified via `X-Telegram-Bot-Api-Secret-Token` (server-side env secret).
- Parses `/start prop_<propertyId>_utm_<source>`.
- Persists/updates `leads` record (`inboundEnquiryVerified: true`), responds with property summary + agent callback booking prompt, and enqueues into `crm-outbox`.
- **Hard Guardrail (`FR-020`)**: Outbound bot message builder statically forbids payment URLs, crypto wallet strings, or deposit instructions.

---

## 4. Atomic Outbound XML/JSON Feeds

### `GET /api/feeds/[tenantSlug]/[format]`
Supported `[format]` values:
- `bayut.xml` (UAE)
- `propertyfinder.xml` (UAE)
- `kyero-v3.9.1.xml` (Cyprus & Spain)
- `idealista.json` (Spain)
- `generic-regional.xml` / `generic-regional.json` (Armenia, Georgia, Turkey)

**Behavior (`FR-024`)**:
- Serves the latest **schema-validated** atomic snapshot from Cloudflare R2 (`feeds/{tenantSlug}/{format}/current`).
- Sets `ETag`, `Last-Modified`, and `Cache-Control: public, s-maxage=300, stale-while-revalidate=600`.
- Filters out `status !== 'active'`, `visibility !== 'public'`, and expired listings (`lastVerifiedAt + autoExpireDays < now`).
- Returns `404` if tenant does not exist or format is disabled for tenant's `marketRegion`.

---

## 5. External CRM Webhook (Follow Up Boss)

### `POST /api/webhooks/fub`
- Verifies `FUB-Signature` header via HMAC-SHA256 (`crypto.timingSafeEqual`) using server-side secret.
- Validates payload, enqueues async reconciliation job in `payload-jobs`, and returns `200 OK` within `< 10s` (typically `< 150ms`) (`FR-022`).
- Handles `STOP` / opt-out events by flagging `private-clients.smsOptOut = true` and recording suppression globally.

---

## 6. Privacy DSR & Operational Health

### `POST /api/admin/gdpr-dsr` *(Authenticated Super Admin / Tenant Privacy Officer)*
- Input: `{ action: 'export' | 'erase', subjectEmail?: string, subjectPhoneE164?: string }`
- `export`: Returns JSON bundle of all `leads` and `private-clients` records for the subject within the tenant.
- `erase`: Scrubs PII (`contactName`, `email`, `phoneE164`, `message`, `ip`, `userAgent`) and sets `anonymizedAt = now()`, while retaining anonymized statutory compliance hashes (`exactDisclosureTextHash`, `inboundEnquiryVerified`, `timestamp`) (`FR-034`).

### `GET /api/health`
- Verifies PostgreSQL (`SELECT PostGIS_Version()`), Redis (`PING`), and returns `200 OK` (`{ status: 'ok', postgis: true, redis: true }`) or `503 Service Unavailable`. Zero secrets or internal stack traces exposed.

---

## 7. Canonical Faceted Routing & Honest HTTP 404 (`FR-030`, `FR-031`)

- Indexable routes follow strict deterministic segment order:
  - `/[locale]/[tx]` (`buy` | `rent`)
  - `/[locale]/[tx]/[city]`
  - `/[locale]/[tx]/[city]/[neighborhood]`
  - `/[locale]/[tx]/[city]/[neighborhood]/[propertyType]`
- Dynamic map/sort/price/attribute filters live in URL hash (`#bbox=...&priceMin=...`) or non-indexable query params with `<link rel="canonical">` pointing to the parent clean route.
- Any unknown location slug, empty facet intersection (`totalDocs === 0`), or out-of-range page (`page > totalPages`) invokes Next.js `notFound()` returning **HTTP `404`** directly on the requested URL (never redirecting to `/404`).
