# Implementation Plan: Multilingual Resident Portal Demo

**Branch**: `specs/001-init`
**Date**: 2026-12-04
**Spec**: `specs/001-init/spec.md` (Post-Clarification v1, Gate 2.5 Audit PASS)
**Audit Trail**: `requirements-audit/001-init/v2` (`PASS`)

---

## 1. Technical Context

| Dimension | Selection | Rationale / Constraints |
| :--- | :--- | :--- |
| **Runtime & Framework** | Node.js 22 LTS + Next.js 16 (App Router) + React 19 + TypeScript (strict) | Единый стек с `undreseller` позволяет точечно перенести проверенные утилиты без освоения нового стека в 5-дневный срок. |
| **CMS / Backend Core** | Payload CMS 3 (`3.94.2` exact pin, `blank` template, **MIT**) | Чистая установка без `templates/website`, без `@payloadcms/plugin-form-builder` и без `richtext-lexical` в пользовательских полях. Точный пин исключает `GHSA-9wh8-6gp5-gx53`, `GHSA-j4q6-g29w-5cmg`, `GHSA-wc63-5fg7-7r49`. |
| **Database** | PostgreSQL 16 (single instance on Turkish VPS) | Нативный адаптер `@payloadcms/db-postgres`, строгий ACID для `PilotRequest` (`RPO = 0`), физическая локализация в Турции (соблюдение KVKK Art. 9). |
| **UI & Styling** | Tailwind CSS + `shadcn/ui` (минимальный набор: Button, Card, Input, Select, Dialog, Badge) | Быстрая сборка mobile-first интерфейса (`320px–2560px`, тач-зоны `>= 44x44px`, A11y из коробки). |
| **Localization (i18n)** | `next-intl` (строго `ru` и `tr`) | Перенос проверенного конфига из `undreseller`. Поддержка турецкой диакритики (`ğüşıöçİ`), переключение языка без потери открытого роута. |
| **Validation & Security** | `zod` + криптографическая подпись cookie `sandboxSessionId` (HMAC-SHA256 via `node:crypto`) + `crypto.randomBytes(16)` для `ticketToken` | Детерминированная валидация длин полей, защита от IDOR (`128-bit`), защита от подделки сессии. |
| **Rate Limiting & Idempotency** | Перенос `rateLimiter.ts` и `clientIp.ts` из `undreseller` + таблица/in-memory TTL-кэш `IdempotencyKeys` (60s) | Нулевая зависимость от Redis при `>= 30 RPS` и `>= 50` параллельных сессиях. |
| **Donor Reuse (`undreseller`)** | Точечный перенос 4 утилит (`rateLimiter.ts`, `clientIp.ts`, `next-intl` config, `Dockerfile`) | Прямой форк 17-коллекционного монолита `undreseller` отклонён (экономия ~40 часов инженерии). |
| **Notification Channel** | Асинхронный локальный webhook/SMTP-оповещатель владельца (таймаут `<= 3000 мс`, non-blocking) | Гарантирует `HTTP 201` при сохранении `PilotRequest` даже при падении почтового релея (`EC-9`), без трансграничного вывоза ПДн. |
| **Hosting & Deployment** | Docker Compose (`app` + `postgres:16`) за Nginx/Caddy на VPS в дата-центре Турции (Стамбул/Измир) | Соблюдение ст. 9 KVKK, `RTO <= 15 мин`, ежедневный `pg_dump` для `PilotRequest`. |

**Unknowns Remaining**: `0` (все ранее открытые вопросы закрыты в `research.md` и `clarify/001-init/v1`).

---

## 2. Architectural Topology Evaluation (Conway's Law)

* **Chosen Topology**: **Modular Monolith** (единый процесс Next.js + встроенный Payload Local API + один инстанс PostgreSQL 16).
* **Justification**: Команда состоит из 1 соло-разработчика (`Bus Factor = 1`), нагрузка ограничена полевым экспериментом (`>= 30 RPS`, `>= 50` одновременных сессий). Ни одно из трёх исключений Конституции для распределённых сервисов (PCI DSS CDE, GPU/CPU гетерогенность, независимые команды) не применимо.
* **Module Boundaries Inside Monolith**:
  1. `src/collections/` — 5 изолированных схем данных (`Announcements`, `Contacts`, `DemoTickets`, `PilotRequests`, `TelemetryEvents`).
  2. `src/lib/sandbox/` — генерация/проверка HMAC-подписанной cookie `sandboxSessionId`, квоты (`20/10`), overlay-слияние поверх `seed`, автоочистка TTL `30 мин`.
  3. `src/lib/security/` — порядок middleware (`Idempotency-Key` → `Honeypot` → `RateLimit` → `UploadGuard 415` → `Zod` → `Access Control`), маскирование PII в логах.
  4. `src/lib/demo-i18n/` — 3 предпереведённых шаблона УК, локальный симулятор автоперевода (`[Демо-автоперевод]`) и fallback на оригинал.
  5. `src/app/[locale]/` — тонкие UI-слои «Режим жителя» (`/resident/*`), «Режим УК» (`/management/*`) и лендинг выбора роли (`/`).

---

## 3. Constitution Check & Applicable Stage Checklists (Principle XIV)

| Constitution Principle | Status | Evaluation & Compliance Notes |
| :--- | :---: | :--- |
| **I–V (Source of Truth, SemVer, Token Economy)** | **PASS** | Новый продуктовый репозиторий не затрагивает генерацию `.claude/` и пайплайн `clai-helpers`. |
| **VI (Cross-AI Review Gate)** | **REQUIRED** | До `/speckit.implement` план и задачи пройдут `/speckit.analyze` + 2 внешних `/speckit.review`. |
| **VII (Artifact Versioning)** | **PASS** | Снапшоты тегов зафиксированы для `spec`, `clarify`, `requirements-audit`; будет создан `plan/001-init/v1`. |
| **VII-B (Business Plan Gate)** | **PASS (Waiver Filed)** | Оформлен `specs/001-init/business-plan-waiver.md` до закрытия планирования и реализации (обязует оформить `docs/business-plan.md` при переходе в `002-*` после вердикта `CONTINUE`). |
| **IX (Two-Phase Review Flow)** | **PASS** | Вся проектная документация ведётся в ветке `specs/001-init`; код пойдёт в `<slug>` после слияния. |
| **X (Zero-Downtime Expand/Contract)** | **PASS** | Первичная схема создаётся аддитивно (Phase 1 Expand); стратегия 4-фазной эволюции зафиксирована в `data-model.md`, включая тест down-migration rollback. |
| **XI (Spike Governance & Disposal)** | **PASS (Phase 0 Experiment)** | Классифицировано как ограниченный **Phase 0 Product Validation Experiment** (`--override-gate: 5 working days`, оформлено в `business-plan-waiver.md`, без конфликта с 2-дневным лимитом R&D-спайка XI.1). Добровольный **Mandatory Code Disposal** (`A-04`) соблюдён на 100%. |
| **XII (QA & Test Artifact Contour)** | **PASS** | Гейт 2.5 (`requirements-audit`) = `PASS`; `preliminary-rtm.md` создан; далее `/speckit.test-design` и `/speckit.qa-signoff`. |
| **XIII (Agent Execution Safety Valves)** | **N/A** | Портал жителей не выполняет произвольный код или shell-команды ИИ-агентов. |
| **XIV (Stage Checklists Selection)** | **BOUND** | Выбраны обязательные чеклисты для `/speckit.qa-signoff` (см. таблицу ниже). |

### Principle XIV — Applicable Checklists Matrix

| Checklist (`.specify/checklists/`) | Applicable? | Binding Verification Focus at `/speckit.qa-signoff` |
| :--- | :---: | :--- |
| `accessibility.md` | **YES** | `NFR-04`: `320px–2560px`, тач-зоны `>= 44x44px`, клавиатура, зум `200%`, `reduced-motion`. |
| `api-contract.md` | **YES** | Статус-коды `201/400/403/404/415/422/429`, `Idempotency-Key`, JSON-схемы `contracts/api-contract.md`. |
| `data-migration.md` | **YES** | Воспроизводимая первичная миграция + idempotent `seed` скрипт + Expand/Contract контракт. |
| `i18n.md` | **YES** | `FR-02`: 100% покрытие RU/TR, турецкая диакритика, fallback на оригинал, сохранение контекста. |
| `operational-readiness.md` | **YES (Mandatory)** | `NFR-03`: Docker healthcheck, турецкий VPS, бэкап `PilotRequest`, локальный офлайн-бэкап для показа. |
| `performance.md` | **YES** | `NFR-01`, `NFR-02`: `p95 <= 400ms`, `p99 <= 800ms`, `LCP <= 2.0s`, `30 RPS` / `50` сессий. |
| `regulatory-compliance.md` | **YES** | KVKK Art. 9 (локализация в TR), Art. 10 (*Aydınlatma Metni*), Decision 2026/348, Law 6563 (İYS). |
| `security.md` | **YES** | STRIDE, `overrideAccess: false`, `128-bit` `ticketToken`, `HTTP 415` на upload, Zero-PII в логах. |
| `spike-governance.md` | **YES** | `A-04`: 5-дневный таймбокс, количественные гейты и протокол утилизации прототипа. |

---

## 4. Middleware Order & Request Processing Pipeline (Carry-Over Fix)

Чтобы исключить конфликт `FR-12 × EC-6` (легитимный повтор запроса после обрыва мобильной сети не должен считаться спамом или создавать дубль), все мутирующие API-обработчики (`POST /api/demo/tickets`, `POST /api/demo/announcements`, `POST /api/pilot-requests`) ДОЛЖНЫ выполнять конвейер строго в следующем порядке:

```text
1. Content-Type Guard (JSON only; multipart/form-data → immediate HTTP 415)
2. Session Cookie Verification (HMAC-SHA256 sandboxSessionId; автосоздание при отсутствии для демо-роутов)
3. Idempotency-Key Lookup (UUIDv4, TTL 60s):
   → Если ключ найден для данной сессии/IP → вернуть сохранённый HTTP-ответ без повторной записи и без списания Rate Limit
4. Honeypot Check (скрытое поле `website` заполнено → silent drop / HTTP 400 + лог `bot_blocked`)
5. Rate Limit Check (clientIp: <= 5 POST/мин → при превышении HTTP 429 + Retry-After: 60)
6. Zod Schema Validation (квантованные длины полей, чекбокс KVKK для PilotRequest → HTTP 400)
7. Sandbox Quota Check (DemoTicket <= 20, Announcement <= 10 → при превышении HTTP 422 + resetHint)
8. Persistence via Payload Local API (строго с overrideAccess: false + контекстом роли, либо изолированный серверный сервис с явной проверкой прав)
9. Save Idempotency Result (TTL 60s) → Non-blocking Async Hooks (Telemetry / Pilot Owner Notification <= 3000ms) → Return HTTP 201
```

---

## 5. STRIDE Threat Model Matrix (Implementation Level)

| STRIDE Threat | Target Surface | Concrete Engineering Mitigation | Verification Test |
| :--- | :--- | :--- | :--- |
| **Spoofing** | `POST /api/pilot-requests`, `POST /api/demo/*` | `clientIp.ts` (доверенный заголовок прокси), `rateLimiter.ts` (`5 req/min`, `429`), honeypot-поле. | Automated Flood Test (6 запросов → 6-й получает `429`). |
| **Tampering** | `DemoTickets`, `Announcements`, cookie `sandboxSessionId` | Cookie подписана HMAC-SHA256 (`HttpOnly`, `SameSite=Lax`, `Secure`), эталонные `seed`-записи имеют `isSeed: true` и запрет на `UPDATE`/`DELETE` из публичных эндпоинтов; `multipart/*` → `415`. | Cookie Tamper Test + Multipart Upload Test (`415`). |
| **Repudiation** | `PilotRequests` (согласие KVKK) | Сервер принудительно проставляет `kvkkNoticeVersion: "v1.0-2026-12"`, серверный UTC `kvkkNoticeAcceptedAt` и SHA-256 хэш IP (без хранения сырого IP в телеметрии). | Integration Assert on DB row fields. |
| **Information Disclosure** | `GET /api/demo/tickets/[token]`, Payload REST/GraphQL API | Отключение публичного GraphQL; дефолтный `access: { read: () => false }` на `PilotRequests` и `TelemetryEvents`; чтение `DemoTickets` требует совпадения `ticketToken` (128-bit hex) **И** текущего `sandboxSessionId`; везде `overrideAccess: false`. | OWASP API1:2023 IDOR Test + Cross-Session Isolation Test (`Session A` vs `Session B`). |
| **Denial of Service** | БД PostgreSQL, память процесса Node.js | Жёсткие квоты `20` тикетов / `10` объявлений на сессию (`422`), лимиты строк в Zod (`<= 2000`), фоновая очистка просроченных сессий каждые `5 минут` (`DELETE WHERE expiresAt < NOW()`), лимит тела запроса Next.js `<= 32 KB`. | Saturation Test (`21-й тикет → 422`) + 50 Concurrent Sessions Stress Test. |
| **Elevation of Privilege** | `/admin` (Payload Admin) vs `/[locale]/management` (Demo УК) | Режим УК в демо не использует сессию Payload Auth и работает через публичные песочные API-роуты в рамках `sandboxSessionId`. Панель `/admin` защищена отдельным сложным паролем и доступна только владельцу стенда. | Negative Role Test (попытка вызова `/api/pilot-requests` из режима УК без admin-сессии → `401/403`). |

---

## 6. Observability & Operational Readiness Review (ORR)

* **Structured PII-Free Logging**: JSON-логи в `stdout` (сбор Docker json-file driver с ротацией `max-size: 10m`, `max-file: 3`). Строгий запрет на логирование полей `contactName`, `contactPhoneOrEmail`, `description_*`, `primaryPain`, `Cookie`, `Authorization`. Логируются только `requestId`, `route`, `statusCode`, `latencyMs`, `sandboxSessionHash` (SHA-256 prefix 8 chars), `errorCode`.
* **SLO / SLI Metrics (`src/lib/observability/metrics.ts`)**:
  * `SLI-1 (Latency)`: программная эмиссия `latencyMs` гистограмм по API-роутам (`p95 <= 400ms`, `p99 <= 800ms`) в структурированный JSON-лог и `/api/health`.
  * `SLI-2 (Error Rate)`: программный счётчик `5xx` ответов (`< 0.5%` в период 10-дневных показов).
  * `SLI-3 (Conversion Pipeline Health)`: программные счётчики `pilot_request_saved_total` против `pilot_notification_failed_total`.
* **Backup, RTO & RPO**:
  * `PilotRequests` (RPO = 0): синхронный коммит в PostgreSQL 16 (WAL enabled) + cron `pg_dump` каждые 6 часов в зашифрованный локальный архив на турецком VPS.
  * `RTO <= 15 минут`: контейнеризированный перезапуск (`docker compose up -d --force-recreate`), предсобранный Docker-образ на сервере + локальный офлайн-инстанс и 3-минутная видеозапись happy path на ноутбуке/телефоне для гарантированного показа при падении мобильной сети на объекте.
* **Rollback Procedure**: При неудачном деплое переключение Docker-тега на предыдущий стабильный образ + проверенный откат аддитивной миграции (`down` в `0001_initial_expand.ts`).

---

## 7. Repository & File Layout

```text
resident-portal-demo/
├── Dockerfile                        # Донор из undreseller (multi-stage standalone)
├── docker-compose.yml                # app + postgres:16 (Turkey VPS)
├── next.config.ts                    # withPayload + withNextIntl + security headers
├── public/
│   └── presets/                      # Ровно 4 статических WebP-пресета (<= 150 KB, no EXIF)
│       ├── lamp.webp
│       ├── leak.webp
│       ├── elevator.webp
│       └── trash.webp
├── src/
│   ├── payload.config.ts             # 5 коллекций + Users (admin only), 0 лишних плагинов
│   ├── collections/
│   │   ├── Users.ts                  # Системный администратор стенда
│   │   ├── Announcements.ts          # FR-04, FR-08
│   │   ├── Contacts.ts               # FR-05 (read-only seed)
│   │   ├── DemoTickets.ts            # FR-06, FR-07, FR-08
│   │   ├── PilotRequests.ts          # FR-10 (B2B PII, strict admin read-only)
│   │   └── TelemetryEvents.ts        # FR-11 (16 events, zero PII)
│   ├── lib/
│   │   ├── sandbox/
│   │   │   ├── session.ts            # HMAC-SHA256 cookie sandboxSessionId
│   │   │   ├── quotas.ts             # 20 tickets / 10 announcements guard
│   │   │   └── cleanup.ts            # TTL 30m eviction + manual reset
│   │   ├── security/
│   │   │   ├── rateLimiter.ts        # Донор из undreseller (5 POST/min)
│   │   │   ├── clientIp.ts           # Донор из undreseller
│   │   │   ├── idempotency.ts        # 60s UUIDv4 deduplication store
│   │   │   └── guards.ts             # Middleware pipeline (415, honeypot, Zod)
│   │   ├── demo-i18n/
│   │   │   ├── templates.ts          # 3 двуязычных шаблона УК (TR/RU)
│   │   │   └── simulator.ts          # Детерминированная локальная симуляция TR ↔ RU
│   │   └── notifications/
│   │       └── pilotAlert.ts         # Non-blocking alert <= 3000ms
│   ├── messages/
│   │   ├── ru.json                   # Замороженный словарь RU + Aydınlatma Metni
│   │   └── tr.json                   # Замороженный словарь TR + Aydınlatma Metni
│   ├── seed/
│   │   └── seed.ts                   # Idempotent seed: эталонные объявления, контакты, 4 демо-обращения
│   └── app/
│       ├── api/
│       │   ├── health/route.ts
│       │   ├── demo/
│       │   │   ├── session/reset/route.ts
│       │   │   ├── tickets/route.ts
│       │   │   ├── tickets/[token]/route.ts
│       │   │   ├── announcements/route.ts
│       │   │   └── telemetry/route.ts
│       │   └── pilot-requests/route.ts
│       └── [locale]/
│           ├── layout.tsx            # Неудаляемый DEMO-баннер + переключатель RU/TR
│           ├── page.tsx              # Единый QR-лендинг («Я житель» / «Я представляю УК»)
│           ├── resident/             # Главная, Контакты, Объявления, Новое обращение, Статус
│           └── management/           # Первый экран с PilotRequest + Очередь + Публикация + Fake-Door
└── tests/
    ├── security.spec.ts              # IDOR, Cross-Session, 415, 422, 429, overrideAccess
    └── e2e-happy-path.spec.ts        # SC-01 (< 180s) на RU и TR
```

---

## 8. Post-Design Constitution Re-Check

После проработки `research.md`, `data-model.md`, `contracts/api-contract.md` и `quickstart.md` все гейты Конституции v1.9.1 пройдены:
* **No AGPL/BSL/SUL contamination**: 100% MIT / Apache-2.0 / BSD стек (`Payload 3`, `Next.js`, `PostgreSQL`, `shadcn/ui`, `zod`, `next-intl`).
* **Zero-PII Telemetry & KVKK Art. 9/10**: соблюдено на уровне схемы данных и турецкого VPS.
* **Ready for Stage 4 (`/speckit.tasks`)**: технический план декомпозируется ровно на 5 рабочих дней (`~35–39` инженерных часов).
