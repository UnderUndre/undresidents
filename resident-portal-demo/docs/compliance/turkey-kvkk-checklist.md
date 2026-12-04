# Turkey KVKK Compliance Checklist (Law No. 6698 & Decision 2026/348)

**Scope**: `resident-portal-demo` (Phase 0 Commercial Validation Demo — Turkey Market)
**Notice Version**: `v1.0-2026-12`

## 1. Data Minimization & Zero Resident PII (KVKK Art. 4 & Decision 2026/348)
- [x] **No Resident Authentication**: Zero resident accounts, zero passwords, zero T.C. Kimlik No / passport / residence permit uploads.
- [x] **No Binary File Uploads**: All `multipart/form-data` payloads to mutating endpoints are rejected at middleware Step 1 with `HTTP 415 FILE_UPLOAD_DISABLED_IN_DEMO`. Ticket photos use 4 static EXIF-free `.webp` presets (`/public/presets/*.webp`).
- [x] **Strict Zero-PII Ticket Schema**: `POST /api/demo/tickets` enforces Zod `.strict()` and explicitly rejects `name`, `phone`, `email`, and `apartment` keys.
- [x] **Explicit Resident Warning**: The issue submission page displays a bilingual warning instructing users not to enter real personal data.
- [x] **30-Minute Sandbox TTL**: All session-scoped demo tickets and announcements carry `sessionExpiresAt = NOW() + 30m` and are automatically purged by background cleanup without altering seed records.

## 2. Explicit Information Notice for B2B Leads (KVKK Art. 10 & Art. 11)
- [x] **Aydınlatma Metni**: `PilotRequestForm` renders a mandatory bilingual (TR & RU) *KVKK Aydınlatma Metni* modal (`v1.0-2026-12`) detailing purpose limitation, local Turkey storage, zero third-party transfer, and Art. 11 deletion rights.
- [x] **Audit Trail**: Every `PilotRequests` record persists `kvkkNoticeVersion` and `kvkkNoticeAcceptedAt`.
- [x] **Admin-Only Access**: `PilotRequests` enforces `access: { read: adminOnly }`. Unauthenticated `GET /api/pilot-requests` unconditionally returns `HTTP 403 FORBIDDEN`.

## 3. Data Residency & Cross-Border Transfer Control (KVKK Art. 9)
- [x] **Zero External Cloud Translation**: Demo TR ↔ RU translation runs deterministically on the local application server (`src/lib/demo-i18n/simulator.ts`).
- [x] **Zero Third-Party Analytics/Cookies**: Zero Google Analytics, Meta Pixel, or external CDNs. Telemetry stores only hashed session IDs (`sandboxSessionHash`, 16 chars) and 16 strict non-PII event names in the local database.
- [x] **Transparent Fake-Door Notice**: Clicking WhatsApp/Telegram integration explains KVKK Decision 2026/348 constraints honestly before directing leads to the pilot form.
- [x] **PII-Free Logs**: `stdout` structured JSON logs omit `contactName`, `contactPhoneOrEmail`, `description_*`, `primaryPain`, `Cookie`, and `Authorization`.

## 4. Turkey VPS Deployment Requirements
- Provision Docker Compose stack (`Dockerfile` + `postgres:16-alpine`) in a Turkey data center (Istanbul/Ankara).
- Terminate TLS 1.3 via Caddy/Nginx reverse proxy; keep PostgreSQL bound to internal Docker network only (`127.0.0.1` / internal bridge).
- Configure strong 32+ byte random `PAYLOAD_SECRET` and `SANDBOX_COOKIE_SECRET` in production `.env`.
