# Implementation Tasks: Multilingual Resident Portal Demo

**Feature Slug**: `001-init`
**Branch**: `specs/001-init` (planning) → `001-init` (implementation)
**Plan**: `specs/001-init/plan.md`
**Spec**: `specs/001-init/spec.md`
**Created**: 2026-12-04
**Total Tasks**: 42 (Micro-decomposed, 15–30 min / `< 500 LOC` each)

---

## Phase 1: Setup & Shared Project Skeleton (Sync Barrier)

**Goal**: Поднять чистый каркас Payload 3 `blank` (`>= 3.93.0`), вынести все общие конфиги до параллельной развилки, проверить лицензии/CVE и подготовить 4 статических WebP-пресета без EXIF.

- [ ] T001 [SETUP] Initialize clean Payload 3 blank project (`payload >= 3.93.0`, Next.js 16, React 19, PostgreSQL adapter, strict TypeScript) without `templates/website`, `@payloadcms/plugin-form-builder`, or `richtext-lexical` in `package.json`, `tsconfig.json`, and `next.config.ts`
- [ ] T002 [SETUP] Install shared dependencies (`zod`, `next-intl`, `tailwindcss`, `shadcn/ui` primitives: Button, Card, Input, Select, Dialog, Badge) and run supply-chain CVE & license audit (`pnpm audit`, SBOM SPDX check confirming zero AGPL-3.0/GPL/BSL/SUL contamination) in `package.json` and `pnpm-lock.yaml`
- [ ] T003 [SETUP] Configure shared `src/payload.config.ts` registering placeholder imports for `Users`, `Announcements`, `Contacts`, `DemoTickets`, `PilotRequests`, `TelemetryEvents` with GraphQL disabled and strict upload disabled
- [ ] T004 [SETUP] Prepare exactly 4 static EXIF-stripped WebP demo presets (`<= 150 KB` each: `lamp.webp`, `leak.webp`, `elevator.webp`, `trash.webp`) and verify file sizes and metadata in `public/presets/`
- [ ] T005 [DOC] Create `specs/001-init/business-plan-waiver.md` documenting Principle VII-B commercial spike waiver and Spike Disposal Protocol (`A-04` / Principle XI)

---

## Phase 2: Foundational Infrastructure & Tracer Bullet (Sync Barrier)

**Goal**: Реализовать сквозной конвейер безопасности, изоляции песочницы, локализации RU/TR и базовую Docker-инфраструктуру для ранней проверки вертикального среза.

- [ ] T006 [BE] Port and adapt `clientIp.ts` and `rateLimiter.ts` (`<= 5 POST/min`, `HTTP 429`, `Retry-After: 60`) from `undreseller` with typed inputs/outputs and structured PII-free JSON logging (zero `console.log`) in `src/lib/security/clientIp.ts` and `src/lib/security/rateLimiter.ts`
- [ ] T007 [BE] Implement HMAC-SHA256 signed `sandboxSessionId` cookie generator/verifier (`HttpOnly`, `SameSite=Lax`, `Secure`) and SHA-256 session hash helper with typed inputs/outputs in `src/lib/sandbox/session.ts`
- [ ] T008 [DB] [Expand] Create additive `idempotency_keys` table schema and initial concurrent index (`idx_idempotency_expires`) via ORM/Payload migration in `src/migrations/0001_initial_expand.ts`
- [ ] T009 [BE] Implement 60-second UUIDv4 `Idempotency-Key` deduplication service via ORM parameterized queries and unified security middleware pipeline (`415` upload guard → session → `Idempotency-Key` → honeypot → `429` rate limit → Zod) in `src/lib/security/idempotency.ts` and `src/lib/security/guards.ts`
- [ ] T010 [FE] Port `next-intl` RU/TR routing configuration and create frozen UI dictionaries with Turkish diacritics (`ğüşıöçİ`) and bilingual *KVKK Aydınlatma Metni* texts in `src/i18n/routing.ts`, `src/messages/ru.json`, and `src/messages/tr.json`
- [ ] T011 [OPS] Port multi-stage standalone `Dockerfile` from `undreseller`, create `docker-compose.yml` (`app` + `postgres:16`), and implement `GET /api/health` route handler with DB connectivity probe in `Dockerfile`, `docker-compose.yml`, and `src/app/api/health/route.ts`
- [ ] T012 [BE] Write TDD-Lite unit tests for HMAC session verification, middleware execution order (`Idempotency-Key` before `RateLimit`), `HTTP 415`, honeypot, and `HTTP 429` in `tests/unit/security-pipeline.test.ts`

---

## Phase 3: US1 — Resident Happy Path (Priority: P1 — Core MVP)

**Story Goal**: Житель по единому QR-коду переключает язык RU ↔ TR, находит аварийный контакт с дисклеймером, читает важное объявление (с автоснятием просроченных) и отправляет Zero-PII `DemoTicket` с фото-пресетом и криптографическим токеном статуса (`FR-01`..`FR-07`, `NFR-04`).
**Independent Test Criteria**: Новый пользователь на мобильном viewport (`375px`) проходит все 3 задания жителя за `<= 2` перехода от главной; попытка multipart upload возвращает `HTTP 415`; чужой `ticketToken` из сессии B возвращает `HTTP 404`.

- [ ] T013 [DB] [US1] [Expand] Create Payload collections `Users`, `Announcements`, `Contacts`, and `DemoTickets` (all fields, `128-bit` unique `ticketToken`, `sandboxSessionId` indexes, default-deny access rules) via ORM in `src/collections/Users.ts`, `src/collections/Announcements.ts`, `src/collections/Contacts.ts`, and `src/collections/DemoTickets.ts`
- [ ] T014 [DB] [US1] Implement idempotent seed script (`seed.ts`) populating synthetic RU/TR `Contacts`, 3 `Announcements` (including 1 expired emergency alert for `EC-3`), and 4 `DemoTickets` (`isSeed: true`) via Payload Local API in `src/seed/seed.ts`
- [ ] T015 [BE] [US1] Implement sandbox quota guard (`<= 20` `DemoTicket`, `<= 10` `Announcement`, `HTTP 422` + `RESET_DEMO`) and session-scoped overlay query service (`overrideAccess: false`) with typed inputs/outputs in `src/lib/sandbox/quotas.ts` and `src/lib/sandbox/residentService.ts`
- [ ] T016 [BE] [US1] Implement `GET /api/demo/announcements` (overlay session records above seed + `expiresAt` filtering) and `POST /api/demo/tickets` (strict Zod schema rejecting PII fields, `10..2000` chars, 4 static `presetPhotoId` enum, `128-bit` token generation) with Zod validation and structured error handling in `src/app/api/demo/announcements/route.ts` and `src/app/api/demo/tickets/route.ts`
- [ ] T017 [BE] [US1] Implement `GET /api/demo/tickets/[token]` enforcing `32-char hex` regex validation and strict `sandboxSessionId` match (returning unified `HTTP 404` on mismatch) with Zod validation and structured error handling in `src/app/api/demo/tickets/[token]/route.ts`
- [ ] T018 [FE] [US1] Build root locale layout with non-removable `DEMO` disclaimer banner, context-preserving RU/TR language switcher, reduced-motion support, and unified QR role-selection landing page («Я житель» / «Я представляю УК») in `src/app/[locale]/layout.tsx` and `src/app/[locale]/page.tsx`
- [ ] T019 [FE] [US1] Build Resident Home, Announcements list (with translation badge, original fallback `EC-4`, expired-emergency empty state `N=0`), and Contacts page (with `tel:` links and emergency disclaimer) in `src/app/[locale]/resident/page.tsx`, `src/app/[locale]/resident/announcements/page.tsx`, and `src/app/[locale]/resident/contacts/page.tsx`
- [ ] T020 [FE] [US1] Build Zero-PII Issue Submission form (preset photo selector for 4 WebP images, `Idempotency-Key` pending lock, form state preservation on network error `EC-6`) and Ticket Status page in `src/app/[locale]/resident/tickets/new/page.tsx` and `src/app/[locale]/resident/tickets/[token]/page.tsx`
- [ ] T021 [BE] [US1] Write TDD-Lite contract tests for `POST /api/demo/tickets` (7-point BVA on description length, `HTTP 415` on multipart upload, `HTTP 422` on 21st ticket, strict PII field rejection) and `GET /api/demo/tickets/[token]` (cross-session `404` IDOR check) in `tests/contract/resident-flow.test.ts`

---

## Phase 4: US2 — Management Operations, Bilingual Preview & Commercial Conversion (Priority: P2)

**Story Goal**: Представитель УК видит CTA «Запросить пилот» на первом экране без прокрутки, обрабатывает `DemoTicket` в очереди, публикует двуязычное объявление через гибридный локальный симулятор, проверяет `Preview as resident`, кликает прозрачный fake-door KVKK 2026/348 и отправляет форму `PilotRequest` с обязательным *Aydınlatma Metni* (`FR-08`..`FR-10`).
**Independent Test Criteria**: ЛПР отвечает на обращение по-турецки, видит перевод в `Preview as resident` на русском, и успешно отправляет `PilotRequest` (`HTTP 201` даже при симулированном таймауте канала уведомлений `> 3000ms`); чтение `PilotRequest` без админ-сессии возвращает `HTTP 401/403`.

- [ ] T022 [DB] [US2] [Expand] Create `PilotRequests` Payload collection (all quantized B2B PII fields, `kvkkNoticeVersion`, `kvkkNoticeAcceptedAt`, `notificationStatus`, strict admin-only `access: { read: isAdmin }`) via ORM in `src/collections/PilotRequests.ts`
- [ ] T023 [BE] [US2] Implement deterministic hybrid translation module (3 pre-translated TR/RU management templates + local dictionary auto-translation simulator with `[Демо-автоперевод]` flag + original-text fallback) with typed inputs/outputs in `src/lib/demo-i18n/templates.ts` and `src/lib/demo-i18n/simulator.ts`
- [ ] T024 [BE] [US2] Implement non-blocking owner notification service (`<= 3000ms` AbortController timeout, updates `notificationStatus` to `SENT` or `FAILED` asynchronously without throwing) with typed inputs/outputs in `src/lib/notifications/pilotAlert.ts`
- [ ] T025 [BE] [US2] Implement `PATCH /api/demo/tickets/[token]` (4-status FSM transitions + bilingual reply `1..2000` chars) and `POST /api/demo/announcements` (title `3..150`, body `10..2000`, `<= 10` quota `HTTP 422`, session overlay) with Zod validation and structured error handling in `src/app/api/demo/tickets/[token]/route.ts` and `src/app/api/demo/announcements/route.ts`
- [ ] T026 [BE] [US2] Implement `POST /api/pilot-requests` (strict Zod schema for all quantized fields, literal `kvkkNoticeAccepted: true` enforcement, `Idempotency-Key` 60s, synchronous PostgreSQL commit returning `HTTP 201`, async `pilotAlert` trigger) and explicit `403` on public `GET` in `src/app/api/pilot-requests/route.ts`
- [ ] T027 [FE] [US2] Build Management Mode home screen with above-the-fold CTA «Запросить пилот для нашего комплекса», `Preview as resident` switcher, and transparent KVKK 2026/348 fake-door modal component in `src/app/[locale]/management/page.tsx` and `src/components/management/FakeDoorModal.tsx`
- [ ] T028 [FE] [US2] Build Management Ticket Queue (filters by status/category/language + empty state `N=0` with «Сбросить фильтры» button) and Ticket Detail Reply drawer (3 templates + «Симулировать автоперевод TR ↔ RU» button) in `src/app/[locale]/management/tickets/page.tsx` and `src/components/management/TicketReplyDrawer.tsx`
- [ ] T029 [FE] [US2] Build Announcement Creation form (TR/RU fields, 3 templates, local translation simulator, `expiresInHours`, quota `422` reset prompt) in `src/app/[locale]/management/announcements/new/page.tsx`
- [ ] T030 [FE] [US2] Build Commercial `PilotRequest` form (`PAID` vs `DISCUSS` tier selector, WhatsApp bridge field, mandatory *KVKK Aydınlatma Metni* modal & checkbox, pending lock + `Idempotency-Key`) in `src/components/management/PilotRequestForm.tsx`
- [ ] T031 [BE] [US2] Write TDD-Lite contract tests for `POST /api/pilot-requests` (Decision Table on KVKK checkbox + field bounds, duplicate `Idempotency-Key` returning 1 DB row, fault-injected notification timeout `> 3000ms` still returning `HTTP 201`, public `GET` returning `401/403`) in `tests/contract/pilot-request.test.ts`
- [ ] T032 [BE] [US2] Write TDD-Lite contract tests for `PATCH /api/demo/tickets/[token]` (FSM transitions + cross-session isolation) and `POST /api/demo/announcements` (`11th` announcement returning `HTTP 422`) in `tests/contract/management-flow.test.ts`

---

## Phase 5: US3 — PII-Free Behavioral Telemetry & Session Lifecycle (Priority: P3)

**Story Goal**: Система неблокирующе фиксирует ровно 16 поведенческих событий без утечки ПДн (позволяя замерить `SC-01 <= 180s`) и поддерживает ручной сброс + автоочистку просроченных демо-сессий (`FR-03`, `FR-11`).
**Independent Test Criteria**: Все 16 разрешённых событий записываются в `telemetry_events` с усечённым хэшем сессии и без текстов форм; сбой БД телеметрии возвращает `HTTP 202` без ошибки в UI; `POST /api/demo/session/reset` полностью очищает пользовательские записи текущей сессии.

- [ ] T033 [DB] [US3] [Expand] Create `TelemetryEvents` Payload collection (16-value strict enum `eventName`, `sandboxSessionHash`, `roleMode`, `language`, admin-only read access) via ORM in `src/collections/TelemetryEvents.ts`
- [ ] T034 [BE] [US3] Implement fire-and-forget `POST /api/demo/telemetry` (Zod allowlist of 16 events, rejects extra PII keys, always returns `HTTP 202` on internal failure) and `POST /api/demo/session/reset` + 5-minute TTL (`30 min`) cleanup scheduler in `src/app/api/demo/telemetry/route.ts`, `src/app/api/demo/session/reset/route.ts`, and `src/lib/sandbox/cleanup.ts`
- [ ] T035 [FE] [US3] Wire lightweight non-blocking client telemetry hook (`useTelemetry`) across Resident and Management views (all 16 events including `ticket_status_opened_after_reply`) and add «Сбросить демо» button in `src/hooks/useTelemetry.ts`
- [ ] T036 [BE] [US3] Write unit/contract tests verifying telemetry allowlist, PII rejection, non-blocking `202` on DB fault, and complete session cleanup via `POST /api/demo/session/reset` in `tests/contract/telemetry-reset.test.ts`

---

## Phase 6: Polish, Security Audit, Performance & Operational Readiness (Sync Barrier)

**Goal**: Подтвердить сквозной `SC-01 <= 180s`, закрыть все 9 чеклистов Principle XIV, выкатить стенд на турецкий VPS с бэкапом `PilotRequest` и зафиксировать `FEATURE FREEZE` перед 10-дневными полевыми показами.

- [ ] T037 [E2E] Implement end-to-end Playwright suite verifying Resident + Management happy path (`SC-01 <= 180s`), RU/TR switching without route loss, `Preview as resident`, empty states (`N=0`), and `PilotRequest` conversion in `tests/e2e/happy-path.spec.ts`
- [ ] T038 [SEC] Execute full OWASP/STRIDE security & log hygiene audit (verify `overrideAccess: false` everywhere, IDOR/BOLA negative tests, `415`/`422`/`429` enforcement, zero PII/cookies in `stdout` logs, `pnpm audit` zero High/Critical CVEs) in `tests/security/owasp-stride.spec.ts`
- [ ] T039 [PERF] Run load & Core Web Vitals benchmark verifying `NFR-01` (`p95 <= 400ms`, `p99 <= 800ms`, mobile `LCP <= 2.0s`) and `NFR-02` (`>= 30 RPS` across `50` concurrent isolated sessions, RAM `<= 512 MB`) in `tests/perf/load-benchmark.ts`
- [ ] T040 [LAW] Verify Turkish & Russian *KVKK Aydınlatma Metni* completeness (Art. 10/11), Turkish VPS data residency proof (Art. 9), KVKK Decision 2026/348 compliance, and Law No. 6563 (İYS) outreach checklist in `docs/compliance/turkey-kvkk-checklist.md`
- [ ] T041 [OPS] Deploy container stack to Turkish VPS with HTTPS reverse proxy, configure 6-hour encrypted `pg_dump` cron for `pilot_requests` (`RPO = 0`), test `RTO <= 15 min` restore drill, generate single stable QR code, and write operational runbook + offline demo backup in `docs/runbooks/demo-operations.md`
- [ ] T042 [QA] Execute manual physical-device QA pass (iPhone Safari, Android Chrome, `320px–2560px` no horizontal scroll, `44x44px` tap targets, `200%` zoom, `reduced-motion`), verify all 9 Principle XIV checklists, and record 3-minute offline fallback demo video in `specs/001-init/qa/manual-device-notes.md`

---

## Dependency Graph (Validated — Acyclic, No Chained Arrows)

```text
# Phase 1: Setup
T001 → T002
T002 → T003, T004, T005

# Phase 2: Foundational (unlocked after Phase 1 sync barrier)
T003 → T006, T007, T008, T010, T011
T006 + T007 + T008 → T009
T009 → T012

# Phase 3: US1 (Resident Happy Path)
T003 + T008 → T013
T013 → T014, T015
T009 + T015 → T016, T017
T004 + T010 → T018
T016 + T018 → T019
T004 + T016 + T017 + T018 → T020
T012 + T014 + T016 + T017 → T021

# Phase 4: US2 (Management Operations & Conversion)
T013 → T022
T010 → T023
T006 → T024
T009 + T015 + T023 → T025
T009 + T022 + T024 → T026
T018 + T025 → T027
T023 + T025 + T027 → T028, T029
T010 + T026 + T027 → T030
T026 → T031
T014 + T025 → T032

# Phase 5: US3 (Telemetry & Session Reset)
T013 → T033
T007 + T009 + T033 → T034
T019 + T020 + T028 + T030 + T034 → T035
T034 → T036

# Phase 6: Polish, Security, Perf & ORR (Sync Barrier)
T021 + T031 + T032 + T035 + T036 → T037
T021 + T031 + T032 + T036 → T038
T011 + T037 → T039
T005 + T010 + T026 → T040
T011 + T038 + T039 + T040 → T041
T037 + T041 → T042
```

**Graph Self-Validation**:
- [x] Every task ID in Dependencies exists in `T001`..`T042`.
- [x] Zero circular dependencies.
- [x] Zero orphan references.
- [x] Fan-in uses `+` only; fan-out uses `,` only.
- [x] Zero chained arrows on a single line.
- [x] Zero overlapping shared-file writes across parallel lanes (`package.json` and `payload.config.ts` extracted to `T001`–`T003`).

---

## Parallel Execution Lanes

| Lane | Focus | Task Chain | Can Run Parallel With |
| :--- | :--- | :--- | :--- |
| **Lane A (`[DB]` + `[BE]` Core)** | Schema, Security Middleware, US1/US2/US3 APIs & Contract Tests | `T008 → T013 → T014/T015 → T016/T017 → T022/T025/T026 → T033/T034 → T036` | Lane B, Lane C, Lane D |
| **Lane B (`[FE]` + i18n)** | Dictionaries, QR Landing, Resident Views, Management Views, Telemetry Hook | `T010 → T018 → T019/T020 → T027 → T028/T029/T030 → T035` | Lane A (after contracts), Lane C, Lane D |
| **Lane C (`[OPS]` Infra)** | Docker, Health Endpoint, Turkish VPS Deployment, Backups & Runbook | `T011 → T041` | Lane A, Lane B, Lane D |
| **Lane D (`[DOC]` + `[LAW]`)** | Business-Plan Waiver & KVKK / İYS Legal Compliance Verification | `T005 → T040` | Lane A, Lane B, Lane C |
| **Lane E (Verification Gate)** | E2E, OWASP/STRIDE Security Audit, Load Benchmark, Physical Mobile QA | `T037 + T038 → T039 → T042` | Runs after Lanes A & B merge |

---

## Critical Path (Longest Dependency Chain)

```text
T001 → T002 → T003 → T008 → T009 → T016 → T020 → T035 → T037 → T039 → T041 → T042
(12 sequential steps; ~22–26 engineering hours on critical path, total effort ~35–39 hours across 5 working days)
```

---

## Agent Summary & Dispatch Plan

| Agent Tag | Task Count | Task IDs | Specialist Command (`.claude/commands/`) | Skills to Load (`.claude/skills/`) | Input Context Sections | Target Paths | Start Condition |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| `[SETUP]` | 4 | `T001–T004` | `orchestrator.md` | `architecture`, `system-design-patterns`, `app-builder`, `clean-code` | `plan.md §1, §7`, `research.md §1` | `package.json`, `next.config.ts`, `src/payload.config.ts`, `public/presets/` | Immediate (Phase 1) |
| `[DB]` | 5 | `T008, T013, T014, T022, T033` | `database-architect.md` | `database-design`, `clean-code` | `data-model.md §1–3`, `plan.md §1` | `src/collections/`, `src/migrations/`, `src/seed/` | After `T003` |
| `[BE]` | 15 | `T006, T007, T009, T012, T015–T017, T021, T023–T026, T031, T032, T034, T036` | `backend-specialist.md` | `api-patterns`, `nodejs-best-practices`, `typescript-expert`, `clean-code` | `contracts/api-contract.md`, `plan.md §4–5`, `spec.md §4` | `src/lib/`, `src/app/api/`, `tests/unit/`, `tests/contract/` | After `T003` / `T008` |
| `[FE]` | 9 | `T010, T018–T020, T027–T030, T035` | `frontend-specialist.md` | `react-patterns`, `nextjs-best-practices`, `tailwind-patterns`, `frontend-design`, `i18n-localization` | `spec.md §3–5`, `contracts/api-contract.md`, `plan.md §7` | `src/app/[locale]/`, `src/components/`, `src/messages/`, `src/hooks/` | After `T003` / `T004` |
| `[OPS]` | 2 | `T011, T041` | `devops-engineer.md` | `docker-expert`, `server-management`, `deployment-procedures`, `bash-linux` | `plan.md §6–7`, `quickstart.md` | `Dockerfile`, `docker-compose.yml`, `src/app/api/health/`, `docs/runbooks/` | After `T003` |
| `[E2E]` | 1 | `T037` | `test-engineer.md` | `testing-patterns`, `webapp-testing`, `tdd-workflow` | `spec.md §3, §9`, `quickstart.md`, `qa/preliminary-rtm.md` | `tests/e2e/` | After US1–US3 (`T035`, `T036`) |
| `[SEC]` | 1 | `T038` | `security-auditor.md` | `vulnerability-scanner`, `ai-engineering-hygiene`, `code-review-checklist` | `plan.md §4–5`, `spec.md §6`, `qa/preliminary-rtm.md` | `tests/security/` | After US1–US3 (`T036`) |
| `[PERF]` | 1 | `T039` | `performance-optimizer.md` | `performance-profiling`, `system-design-patterns` | `spec.md §5 (NFR-01, NFR-02)`, `research.md §4` | `tests/perf/` | After `T037` |
| `[DOC]` | 1 | `T005` | `documentation-writer.md` | `documentation-templates`, `knowledge-adaptation` | `plan.md §3`, `research.md §4` | `specs/001-init/business-plan-waiver.md` | After `T002` |
| `[LAW]` | 1 | `T040` | `project-planner.md` | `plan-writing`, `code-review-checklist` | `spec.md §6`, `plan.md §3` | `docs/compliance/` | After `T005`, `T010`, `T026` |
| `[QA]` | 1 | `T042` | `test-engineer.md` | `webapp-testing`, `testing-patterns` | `spec.md §5 (NFR-04)`, `plan.md §3 (Principle XIV)` | `specs/001-init/qa/` | After `T037`, `T041` |

---

## Implementation Strategy (5-Day Sprint Cut-Line)

1. **Day 1 (Setup + Foundational)**: `T001`–`T012` → к вечеру поднят чистый Payload 3 в Docker с `health`, HMAC-сессией, middleware `415/429/Idempotency` и словарями RU/TR.
2. **Day 2 (US1 Backend + DB + Seed)**: `T013`–`T017`, `T021` → готовый и протестированный API-слой жителя с `seed.ts`.
3. **Day 3 (US1 Frontend + US2 Backend)**: `T018`–`T020`, `T022`–`T026` → живой мобильный контур жителя + бэкенд УК и `PilotRequest`.
4. **Day 4 (US2 Frontend + US3 Telemetry & Reset)**: `T027`–`T036` → полный двусторонний цикл, `Preview as resident`, fake-door, `PilotRequest` и 16 событий телеметрии.
5. **Day 5 (Polish, Security, Perf, Turkey VPS Deploy & Feature Freeze)**: `T037`–`T042` → зелёный E2E, аудит STRIDE, нагрузочный тест `30 RPS`, выкатка в Турцию, QR-код, `FEATURE FREEZE`.
6. **Emergency Cut-Line (if behind schedule)**: В рамках MVP-минимума строго сохраняются `US1` (`T013–T021`), `PilotRequest` (`T022, T026, T030, T031`), очередь/ответ УК (`T025, T027, T028`) и `T038/T041`. Допустимо временно урезать только фильтры очереди и 3 текстовых шаблона (оставив 1 шаблон), не трогая security-гейты и день полевых показов.
