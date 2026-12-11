# Demo Operations Runbook (`resident-portal-demo`)

## 1. Local & Production Startup
- **Development (local SQLite fallback)**:
  ```bash
  npm run dev
  ```
- **Production (Turkey VPS with Docker Compose + PostgreSQL 16)**:
  ```bash
  cd resident-portal-demo
  cp .env.example .env
  # Fill PAYLOAD_SECRET, SANDBOX_COOKIE_SECRET, POSTGRES_PASSWORD, SEED_ADMIN_PASSWORD
  docker compose up -d --build
  ```

## 2. Healthcheck & SLI Monitoring (M1 / T011)
- Endpoint: `GET /api/health`
- Verifies active database connection and returns programmatic SLI counters:
  - `sli.sli1_latency`: `p95Ms`, `p99Ms` (Target: p95 <= 800ms)
  - `sli.sli2_errorRate`: `totalRequests`, `total5xx`, `errorRatePct` (Target: < 1%)
  - `sli.sli3_conversionPipeline`: `pilot_request_saved_total`, `pilot_notification_sent_total`, `pilot_notification_failed_total` (Alert if `pilot_notification_failed_total` increments)
  - `sli.security`: `bot_blocked_total`

## 3. Idempotent Seeding & Sandbox Reset
- Seed runs automatically via `payload.config.ts` `onInit` or manually via:
  ```bash
  npm run --workspace=resident-portal-demo seed
  ```
- Re-running seed never duplicates the 6 contacts, 3 announcements, or 4 demo tickets.
- Users can reset their individual session anytime via the «Сбросить демо» / «Demoyu sıfırla» button (`POST /api/demo/session/reset`).

## 4. Database Migration & Rollback Verification (M1 / T008)
- Forward migration (`up()`): `src/migrations/20261211_144334_initial_expand.ts` creates `idempotency_keys` and its expiry index (`CREATE TABLE IF NOT EXISTS`).
- Reversible rollback (`down()`): drops `idx_idempotency_keys_expires_at` and `idempotency_keys` (`DROP ... IF EXISTS`).
- Automated verification: `npm test` runs `tests/unit/security-pipeline.test.ts` validating both `up()` and `down()`.

## 5. Incident Response
- **Rate Limit Spike (`429`)**: Confirm `X-Real-IP` / `X-Forwarded-For` header forwarding from reverse proxy; check `bot_blocked_total` in `/api/health`.
- **Pilot Alert Notification Failure (`notificationStatus: FAILED`)**: Lead is ALREADY safely persisted in PostgreSQL `pilot_requests`. Inspect `/admin/collections/pilot-requests` to retrieve all leads and verify `PILOT_ALERT_WEBHOOK_URL`.
- **Phase 0 Kill-Switch (`A-04`)**: If 14-day commercial validation fails decision gates, export `pilot_requests` + `telemetry_events` for retrospective, then `docker compose down -v` to decommission cleanly.
