# UnderUndre — Demo Hub (001 + 002)

One command, one hub, both working demos:

- **002 · Real Estate Payload Core** — multi-market real estate platform (Vite + React 19 + Express).
- **001 · Resident Portal** — bilingual (RU/TR) resident and management-company portal (Next.js 15 + Payload 3.94 + SQLite).

The hub is `http://localhost:3000/` by default (`/demos` is an alias). It polls both demos and shows whether each one is online.

## How the merge works

002 is a Vite/React/Express demo with an in-memory platform store. 001 is a full Next.js/Payload application with its own collections, sessions, SQLite database and security pipeline. We do not rewrite either demo.

The 002 Express server is the single Node process and the single public port. It embeds the full 001 Next app in the same process through `server/resident-portal.ts` and routes:

- 002 owns `/api/health`, `/api/catalog/...`, `/api/demos/status` and the SPA at `/core`.
- 001 owns `/ru`, `/tr`, `/admin`, `/_next/`, `/api/demo/...`, `/api/pilot-requests`, `/api/resident/health` and Payload `/api/[...slug]`.

That gives one process, one port and one SQLite database, while 001 keeps its Next.js/Payload/security stack intact. This is runtime embedding, not a source-level merge: 001 is not rewritten into 002. The hub is at `/` (with `/demos` as an alias) and polls both halves of the same process.

## Quick start

Prerequisites: Node.js 22+, npm, pnpm (for the 001 app), and dependencies installed in both apps.

```bash
npm install
cd resident-portal-demo && pnpm install && cd ..
npm run dev
```

Then open:

- **Demo hub:** http://localhost:3000/ (also `/demos`)
- **002 core:** http://localhost:3000/core
- **001 resident (RU):** http://localhost:3000/ru/resident (or `/ru` for the role picker)
- **001 management (RU):** http://localhost:3000/ru/management
- **001 resident (TR):** http://localhost:3000/tr/resident
- **001 management (TR):** http://localhost:3000/tr/management

`npm run dev` starts one Node process on port 3000 with both demos. It waits for `/api/health` and `/api/resident/health`, writes `.demo-hub.json`, and prints the hub URL. `Ctrl+C` stops the process.

Custom port:

```bash
PORT=4000 npm run dev
```

The hub and smoke script follow `.demo-hub.json`; if you run the server directly, pass `CORE_URL` / `RESIDENT_URL` (both the same origin) to the smoke tests.

### If port 3000 is busy

`npm run dev` and `npm run demo:prod` try 3000, then the next free port. There is no second 001 listener. The actual URL is printed and written to `.demo-hub.json`; `npm run test:demos` and `npm run test:resident-flow` read that file automatically. When you run `tsx server.ts` directly, the log prints `server.started` / `server.port_fallback` with the actual port.

## Production mode

```bash
npm run demo:prod
```

This builds the 002 Vite app, builds the 001 Next app, and starts one Node process in production. Both apps are served by that process, and the hub is at `/` (with `/demos` as an alias). There is no second listener.

The merged 001 runs in-process, so `CLIENT_IP_SOURCE=direct` applies to the embedded Next server. If you put it behind a reverse proxy (nginx, Caddy, cloud load balancer), set `CLIENT_IP_SOURCE=proxy` and make sure the proxy sends `X-Forwarded-For`; in `proxy` mode the app fails closed with HTTP 429 when no trusted proxy header is present.

Useful environment variables:

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `PORT` | `3000` | Single public port for the merged 002 + 001 process |
| `CORE_URL` / `RESIDENT_URL` | same origin by default | URLs used by `npm run test:demos`; both are the same origin |

## Test both demos

```bash
npm run test:demos
```

The smoke check is read-only. It verifies:

- root `/` serves the hub, `/core` serves the 002 SPA shell, and `/api/health`, catalog search and `/api/demos/status` work
- 001 `/api/resident/health`, the RU landing, resident and management modes, announcements API and contacts API

It warms up the first 001 request (Next compiles on demand in dev), then retries briefly. It exits non-zero if either half is down or an endpoint regresses.

Optional full resident flow — creates one zero-PII ticket, posts a management reply, checks the resident status, then resets the sandbox session:

```bash
npm run test:resident-flow
```

## Running 001 alone

- `cd resident-portal-demo && pnpm dev` (http://localhost:3001) for isolated 001 work. The merged demo embeds 001 and has no separate 3001 listener; `npm run dev` is the only combined dev command.

## 001 constraints preserved

- No real PII in `DemoTicket` (no name/phone/email/apartment fields); description 10..2000 chars; 4 static WebP photo presets (≤150 KB, no EXIF).
- No arbitrary file uploads (server returns HTTP 415).
- Hybrid demo translation (3 pre-translated templates + manual TR/RU fields + simulated auto-translate); fallback to original language.
- Rate limit: ≤5 POST/min per IP (HTTP 429, Retry-After: 60); idempotency via `Idempotency-Key` (UUIDv4, 60s window).
- Per-session quotas: max 20 `DemoTicket` and 10 `Announcement`, 30-minute TTL.
- KVKK-compliant: `Aydınlatma Metni` required before `PilotRequest` submission, no public debt lists (fake-door only).

## Specs

- 001: `specs/001-init/spec.md`, `plan.md`, `tasks.md`, QA under `specs/001-init/qa/`.
- 002: `specs/002-real-estate-payload-core/spec.md`, `plan.md`, `tasks.md`, `quickstart.md`.

## Troubleshooting

- **Port already in use:** stop the other process or set `PORT`.
- **001 says Next binary not found:** run `pnpm install` in `resident-portal-demo`.
- **001 build warning about multiple lockfiles:** expected; the 001 app keeps its own `pnpm-lock.yaml`. The unified production build uses `pnpm build --no-lint` to avoid a pre-existing ESLint plugin resolution warning.
- **Hub shows one demo offline:** both halves are one process; check `/api/resident/health` and the server log. If 001 failed to initialize, restart. The first `/ru` request can compile Next on demand and take tens of seconds; `npm run test:demos` warms it up.
- **Hub shows both offline:** check that `npm run dev` is running and that the process did not fall back to another port; read `.demo-hub.json`.
