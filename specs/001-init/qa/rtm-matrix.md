# Requirements & Risk Traceability Matrix (RTM): 001-resident-portal-demo

**Standard**: ISO/IEC/IEEE 29119-2, 29119-3, 29119-4
**Created**: 2026-12-04
**Coverage**: 12/12 FR (100%) + 4/4 NFR (100%)
**Risk >= 20 Gate**: 3/3 Critical FRs covered by Decision Table + State Transition + Exploratory Charter + UAT (`FR-03`, `FR-10`, `FR-12`)

## 1. Functional Requirements Traceability (`FR ↔ Task ↔ TC ↔ Bug`)

| Req ID | Суть | Impact | Prob | Risk Score | Test Tier | Test Cases | Task | Implementation PR | Defect IDs |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- | :--- | :--- | :--- |
| **FR-01** | Переключатель ролей (Житель/УК) и неудаляемый `DEMO`-баннер | 3 | 2 | **6** | Smoke | `TC-RPD-001` | `T018` | `[PENDING]` | — |
| **FR-02** | RU/TR переключение без потери контекста, турецкая диакритика, 3 шаблона, локальный автоперевод и fallback | 4 | 4 | **16** | Smoke, Sanity | `TC-RPD-002`, `TC-RPD-012`, `TC-RPD-013` | `T010`, `T018`, `T023` | `[PENDING]` | — |
| **FR-03** | Сессионная изоляция (`sandboxSessionId`), квоты `20/10` (`HTTP 422`), TTL `30 мин` и ручной сброс | 5 | 4 | **20** | Smoke, Sanity, Extended | `TC-RPD-003`, `TC-RPD-004`, `TC-RPD-005`, `TC-RPD-020`, `EC-CHARTER-01`, `UAT-001` | `T007`, `T015`, `T034` | `[PENDING]` | — |
| **FR-04** | Главная жителя, overlay объявлений поверх `seed`, автоснятие по `expiresAt` и состояние `N=0` | 4 | 3 | **12** | Sanity, Regression | `TC-RPD-006`, `TC-RPD-007` | `T013`, `T016`, `T019` | `[PENDING]` | — |
| **FR-05** | Справочник контактов, `tel:` ссылки и аварийный дисклеймер | 2 | 2 | **4** | Regression | `TC-RPD-008` | `T014`, `T019` | `[PENDING]` | — |
| **FR-06** | Zero-PII `DemoTicket` (`10..2000` симв.), 4 WebP-пресета (`<= 150 KB`), `HTTP 415` на upload | 5 | 3 | **15** | Smoke, Sanity | `TC-RPD-009`, `TC-RPD-010`, `TC-RPD-011` | `T004`, `T016`, `T020`, `T021` | `[PENDING]` | — |
| **FR-07** | 128-битный `ticketToken` и 4 статуса (`RECEIVED`, `IN_PROGRESS`, `RESPONDED`, `CLOSED`) | 5 | 3 | **15** | Smoke, Sanity | `TC-RPD-009`, `TC-RPD-014`, `TC-RPD-015` | `T013`, `T017`, `T020` | `[PENDING]` | — |
| **FR-08** | Очередь УК (фильтры + `N=0`), смена статуса, ответ (`1..2000`), создание `Announcement` (`3..150`/`10..2000`), `Preview` | 4 | 4 | **16** | Smoke, Sanity, Regression | `TC-RPD-012`, `TC-RPD-014`, `TC-RPD-016`, `TC-RPD-017` | `T025`, `T027`, `T028`, `T029`, `T032` | `[PENDING]` | — |
| **FR-09** | Прозрачный fake-door модальный компонент KVKK 2026/348 с переходом к `PilotRequest` | 3 | 2 | **6** | Regression | `TC-RPD-018` | `T027` | `[PENDING]` | — |
| **FR-10** | Форма `PilotRequest` (квантованные поля + чекбокс *KVKK Aydınlatma Metni*), `HTTP 201` + async fallback `<= 3000ms` | 5 | 4 | **20** | Smoke, Sanity, Extended | `TC-RPD-019`, `TC-RPD-021`, `TC-RPD-022`, `EC-CHARTER-02`, `UAT-002` | `T022`, `T024`, `T026`, `T030`, `T031`, `T040` | `[PENDING]` | — |
| **FR-11** | Неблокирующая телеметрия (`16` событий, Zero PII) и расчёт `SC-01 <= 180s` | 4 | 3 | **12** | Sanity, Regression | `TC-RPD-020` (part B), `TC-RPD-023` | `T033`, `T034`, `T035`, `T036` | `[PENDING]` | — |
| **FR-12** | Серверный Access Control (`overrideAccess: false`), запрет чтения `PilotRequest`, Rate Limit (`<= 5/мин`, `429`), Honeypot, `Idempotency-Key` (`60s`) | 5 | 5 | **25** | Smoke, Sanity, Extended | `TC-RPD-003`, `TC-RPD-015`, `TC-RPD-021`, `TC-RPD-024`, `TC-RPD-025`, `EC-CHARTER-03`, `UAT-003` | `T006`, `T009`, `T012`, `T026`, `T038` | `[PENDING]` | — |

*(Note: Minor spec discrepancy logged from Gate 2.5 Audit — `FR-11` prose mentions `15` events while the explicit enum list contains `16` events; all test cases validate against the canonical `16`-event allowlist from `contracts/api-contract.md` §6.)*

---

## 2. NFR Traceability & Level 1 Evidence Table

| NFR ID | Категория | Требование | Метод валидации | Инструмент | Threshold | Task | Evidence (файл) | Статус |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **NFR-01** | Latency | Сервер `p95 <= 400ms`, `p99 <= 800ms`; мобильный `LCP <= 2.0s` (4G throttling) | Нагрузочный тест + Lighthouse Mobile | `k6` / `autocannon` + Lighthouse CLI | `p95 <= 400ms`, `p99 <= 800ms`, `LCP <= 2.0s` | `T039` | `[PENDING: qa/evidence/nfr01-perf.json]` | `[ ]` |
| **NFR-02** | Throughput & Concurrency | `>= 30 RPS` и `>= 50` одновременных изолированных сессий без утечек памяти (`RAM <= 512 MB`) | Стресс-тест 50 параллельных cookie-сессий | `tests/perf/load-benchmark.ts` + `docker stats` | `>= 30 RPS`, `0` 5xx, `RSS <= 512 MB` | `T039` | `[PENDING: qa/evidence/nfr02-stress.json]` | `[ ]` |
| **NFR-03** | Availability, RTO & RPO | Uptime `>= 99.5%`, `RTO <= 15 мин`, `RPO = 0` для `pilot_requests`, non-blocking alert `<= 3000ms` | Fault Injection + Restore Drill на турецком VPS | `docker compose`, `pg_dump`/`pg_restore`, curl timer | Restore `<= 15m`, `0` потерянных строк `pilot_requests` | `T041` | `[PENDING: qa/evidence/nfr03-dr-drill.log]` | `[ ]` |
| **NFR-04** | Mobile Ergonomics & A11y | `320px–2560px` без горизонтального скролла, тач-зоны `>= 44x44px`, зум `200%`, `reduced-motion` | Ручная и автоматическая проверка viewport + A11y | Playwright + iPhone Safari + Android Chrome + axe-core | `0` horizontal overflow, `0` critical axe violations | `T042` | `[PENDING: qa/evidence/nfr04-mobile-a11y.md]` | `[ ]` |

---

## 3. Exploratory Test Charters (Mandatory for Risk >= 20)

| Charter ID | Target Req | Timebox | Mission & Attack Focus |
| :--- | :--- | :---: | :--- |
| **EC-CHARTER-01** | `FR-03` (Risk 20) | 30 min | Атаковать изоляцию песочницы из двух браузеров (Chrome + Incognito): подменить значение cookie `sandboxSessionId`, переслать чужую cookie, упереться в квоту 20/10 и нажать «Сбросить демо» во время параллельного PATCH-запроса. |
| **EC-CHARTER-02** | `FR-10` (Risk 20) | 30 min | Проверить устойчивость сбора лидов `PilotRequest`: отправить форму при отключённом SMTP/webhook, при обрыве мобильной сети (offline → online double-click), с турецкими спецсимволами (`İstanbul, Şişli, Çankaya`) и без чекбокса *Aydınlatma Metni*. |
| **EC-CHARTER-03** | `FR-12` (Risk 25) | 45 min | Провести рекогносцировку публичных эндпоинтов: попытаться обратиться к Payload REST (`/api/pilot-requests`, `/api/telemetry-events`, `/api/users`), проверить закрытие GraphQL (`/api/graphql`), проверить перебор `ticketToken`, обойти Rate Limit через подмену `X-Forwarded-For` и проверить `stdout` логи контейнера на утечку PII/cookies. |
