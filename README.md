# undresidents — Multilingual Resident Portal Demo

Risk-adjusted 5-day build + 10-day field validation experiment for a bilingual (RU/TR) resident communication and service request portal targeting residential complexes in Turkey.

## What it is

A public, mobile-first bilingual (RU/TR) demo stand with two modes:

- **Resident mode** — view announcements, find contacts, submit a zero-PII demo issue (`DemoTicket`).
- **Management company mode** — triage demo issues, publish bilingual announcements, preview as resident, submit a pilot request (`PilotRequest`).

All demo data is isolated per `sandboxSessionId` (max 20 `DemoTicket` and 10 `Announcement` per session, 30-min TTL).

## Quick start

```bash
cd resident-portal-demo
pnpm install
pnpm dev          # http://localhost:3000
```

Other commands: `pnpm build`, `pnpm start`, `pnpm lint`, `pnpm validate` (tsc), `pnpm test` (vitest), `pnpm seed`.

## Configuration

Copy `.env.example` to `.env` and set `DATABASE_URL` (Postgres) or `DATABASE_URI` (SQLite via `PAYLOAD_DATABASE=sqlite`). Run `pnpm generate:types` after changing collections.

## Key constraints

- No real PII in `DemoTicket` (no name/phone/email/apartment fields); description 10..2000 chars; 4 static WebP photo presets (≤150 KB, no EXIF).
- No arbitrary file uploads (server returns HTTP 415).
- Hybrid demo translation (3 pre-translated templates + manual TR/RU fields + simulated auto-translate); fallback to original language.
- Rate limit: ≤5 POST/min per IP (HTTP 429, Retry-After: 60); idempotency via `Idempotency-Key` (UUIDv4, 60s window).
- KVKK-compliant: data hosted in Turkey, `Aydınlatma Metni` required before `PilotRequest` submission, no public debt lists (fake-door only).

## Spec

Full specification: `specs/001-init/spec.md`. Plan, tasks, QA artifacts and reviews: `specs/001-init/`.
