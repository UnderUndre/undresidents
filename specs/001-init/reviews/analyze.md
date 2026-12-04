# SpecKit Analyze: 001-init

**Reviewer**: analyze (Claude self-consistency)
**Reviewed at**: 2026-12-04T12:10:00Z
**Commit**: [UNCOMMITTED / LOCAL WORKING TREE]
**Artifacts**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/api-contract.md`, `quickstart.md`, `tasks.md`, `requirements-audit.md`, `qa/rtm-matrix.md`, `qa/test-cases.md`, `qa/uat-scenarios.md`, `qa/regression-suite.md`

---

## Findings

| ID | Category | Severity | Location(s) | Summary | Recommendation |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **D1** | Constitution Alignment (VII-B) | **CRITICAL** | `plan.md §3`, `tasks.md (T005)` | Коммерческая фича не имеет ни `docs/business-plan.md`, ни существующего файла `specs/001-init/business-plan-waiver.md` на этапе планирования. Создание waiver отложено на задачу реализации `T005`, что нарушает Принцип VII-B (waiver или бизнес-план обязательны ДО планирования/реализации). | Создать `specs/001-init/business-plan-waiver.md` немедленно (до закрытия планирования) и удалить `T005` из `tasks.md` (или переквалифицировать в проверку наличия). |
| **G1** | Agent Routing / Shared File Race | **CRITICAL** | `tasks.md (T016, T017, T025, Dependency Graph)` | Задачи `T016` (`src/app/api/demo/announcements/route.ts`) и `T017` (`src/app/api/demo/tickets/[token]/route.ts`) изменяют те же файлы роутов, что и `T025`, но в Dependency Graph отсутствуют прямые рёбра `T016 → T025` и `T017 → T025`. В параллельной полосе возникает гонка перезаписи файла. | Добавить явные зависимости `T016 + T017` в fan-in узла `T025` (`T009 + T015 + T016 + T017 + T023 → T025`) либо развести GET/POST/PATCH по отдельным сервисным хендлерам с общей `[SETUP]`-заглушкой роута. |
| **D2** | Constitution Alignment (XI.1) | **HIGH** | `plan.md §3`, `research.md §4`, `spec.md (A-04)` | Принцип XI.1 Конституции жёстко ограничивает R&D-спайки таймбоксом `<= 2 days`. В `plan.md §3` заявлено одностороннее исключение «5-day commercial validation demo» без поправки Конституции и без `--override-gate`. | Либо классифицировать 5-дневное демо как ограниченный **Product Experiment / Phase 0 Release** (убрав классификацию «XI Spike» при сохранении добровольной утилизации кода по `A-04`), либо оформить явный `--override-gate` с обоснованием 5-дневного окна. |
| **I1** | Supply Chain & Pinning | **HIGH** | `plan.md §1`, `tasks.md (T001)` | Версия ключевой зависимости `payload` задана плавающим диапазоном (`>= 3.93.0`) вместо точного пина версии с учётом серии ноябрьских GHSA 2026 года (`GHSA-9wh8-6gp5-gx53`, `GHSA-j4q6-g29w-5cmg`, `GHSA-wc63-5fg7-7r49`). | Зафиксировать точную патченную версию `payload` (exact pin без `^`/`>=` в `package.json`) и добавить в `T002` явную проверку отсутствия указанных 2026 GHSA в `pnpm-lock.yaml`. |
| **M1** | Observability & Rollback Verification | **HIGH** | `plan.md §6`, `tasks.md (T008, T039, T041)` | В `plan.md §6` заявлены метрики `SLI-1..SLI-3` и откат аддитивной миграции, однако в `tasks.md` нет задачи на программную эмиссию счётчиков `pilot_request_saved_total` / `pilot_notification_failed_total` и `latencyMs` гистограмм, а также нет задачи на тест down-migration rollback (Pass J / Pass M). | Добавить задачу эмиссии структурированных SLI-метрик (в Phase 2/5) и явно включить проверку down-migration rollback в `T008` / `T041`. |
| **F1** | Terminology / Count Drift | **MEDIUM** | `spec.md (FR-11, §7)` vs `contracts/api-contract.md §6`, `tasks.md (T033–T035)` | В тексте `spec.md` (`FR-11` и `§7`) указано «ровно `15` поведенческих событий», тогда как фактический перечень в скобках, `contracts/api-contract.md`, `qa/rtm-matrix.md` и `tasks.md` содержат **`16` событий**. | Исправить опечатку `15` → `16` в `spec.md` (`FR-11` и `§7`) для 100% согласованности с контрактом и RTM. |
| **C1** | Underspecification (Bounds) | **MEDIUM** | `spec.md (FR-08)`, `contracts/api-contract.md §4` | В `POST /api/demo/announcements` передаётся поле `expiresInHours` (пример `24`), но не заданы допустимые числовые границы (min/max часов) ни в `FR-08`, ни в `contracts/api-contract.md`. | Зафиксировать явные границы `expiresInHours`: целое число от `1` до `720` часов (30 дней) в `contracts/api-contract.md §4` и Zod-схеме `T025`. |
| **F2** | Data Model Alignment | **LOW** | `spec.md (§8)` vs `data-model.md (§2.1, §2.3, §2.4)` | В `data-model.md` добавлены вспомогательные технические поля (`isSeed`, `sessionExpiresAt`, `notificationStatus`, таблица `idempotency_keys`), отсутствующие в высокоуровневой таблице `spec.md §8`. | Допустимая детализация уровня проектирования; явное противоречие отсутствует (отмечено для прозрачности трассировки). |

---

## Coverage Summary

| Requirement Key | Has Task? | Task IDs | RTM TC Coverage | Notes |
| :--- | :---: | :--- | :--- | :--- |
| `FR-01` (Role Switcher & Demo Banner) | **YES** | `T018` | `TC-RPD-001` | Covered |
| `FR-02` (Bilingual RU/TR & Hybrid Translation) | **YES** | `T010`, `T018`, `T023` | `TC-RPD-002`, `TC-RPD-012`, `TC-RPD-013` | Covered |
| `FR-03` (Sandbox Isolation, Quotas `20/10`, Reset) | **YES** | `T007`, `T015`, `T034` | `TC-RPD-003..005`, `TC-RPD-020`, `EC-CHARTER-01`, `UAT-001` | Risk 20 — Full Critical Coverage |
| `FR-04` (Resident Home, Overlay & Expiry `N=0`) | **YES** | `T013`, `T016`, `T019` | `TC-RPD-006`, `TC-RPD-007` | Covered |
| `FR-05` (Contacts & Emergency Disclaimer) | **YES** | `T014`, `T019` | `TC-RPD-008` | Covered |
| `FR-06` (Zero-PII `DemoTicket`, 4 WebP, `415`) | **YES** | `T004`, `T016`, `T020`, `T021` | `TC-RPD-009`, `TC-RPD-010`, `TC-RPD-011` | Covered |
| `FR-07` (`128-bit` Token & 4-Status FSM) | **YES** | `T013`, `T017`, `T020` | `TC-RPD-009`, `TC-RPD-014`, `TC-RPD-015` | Covered |
| `FR-08` (Management Queue, Reply, Publish, Preview) | **YES** | `T025`, `T027`, `T028`, `T029`, `T032` | `TC-RPD-012`, `TC-RPD-014`, `TC-RPD-016`, `TC-RPD-017` | See `G1` & `C1` |
| `FR-09` (KVKK 2026/348 Transparent Fake-Door) | **YES** | `T027` | `TC-RPD-018` | Covered |
| `FR-10` (`PilotRequest`, *Aydınlatma Metni*, Fallback) | **YES** | `T022`, `T024`, `T026`, `T030`, `T031`, `T040` | `TC-RPD-019`, `TC-RPD-021`, `TC-RPD-022`, `EC-CHARTER-02`, `UAT-002` | Risk 20 — Full Critical Coverage |
| `FR-11` (Non-Blocking Telemetry, Zero PII) | **YES** | `T033`, `T034`, `T035`, `T036` | `TC-RPD-020`, `TC-RPD-023` | See `F1` (`15` vs `16`) |
| `FR-12` (Access Control, Rate Limit, Honeypot, Idempotency) | **YES** | `T006`, `T009`, `T012`, `T026`, `T038` | `TC-RPD-003`, `TC-RPD-015`, `TC-RPD-021`, `TC-RPD-024`, `TC-RPD-025`, `EC-CHARTER-03`, `UAT-003` | Risk 25 — Full Critical Coverage |
| `NFR-01` (Latency `p95 <= 400ms`, `LCP <= 2.0s`) | **YES** | `T039` | `NFR-01` Evidence Table | See `M1` |
| `NFR-02` (Throughput `30 RPS` / `50` sessions) | **YES** | `T039` | `NFR-02` Evidence Table | Covered |
| `NFR-03` (SLA `99.5%`, `RTO <= 15m`, `RPO = 0`) | **YES** | `T011`, `T024`, `T041` | `NFR-03` Evidence Table | See `M1` (rollback test) |
| `NFR-04` (Mobile `320–2560px`, `44x44px`, A11y) | **YES** | `T018`, `T042` | `NFR-04` Evidence Table | Covered |

---

## Constitution Alignment Issues

* **Principle VII-B (Business Plan Stage)**: Отсутствует `docs/business-plan.md` или оформленный `specs/001-init/business-plan-waiver.md` до завершения фазы планирования (`D1` — **CRITICAL**).
* **Principle XI.1 (Spike Governance Timebox)**: Заявленный 5-дневный таймбокс превышает предел `<= 2 days` без формального разделения статуса фичи или явного override (`D2` — **HIGH**).
* **Principle XII (QA & Test Artifact Contour)**: **PASS** — 100% FR/NFR покрыты в `qa/rtm-matrix.md`; все 3 требования с `Risk >= 20` (`FR-03`, `FR-10`, `FR-12`) имеют Decision Table + State Transition + Exploratory Charter + UAT; незаверифицированных `[x]` чекбоксов (XII.4) не обнаружено (`0/42` завершены).
* **Principle XIV (Stage Checklists)**: **PASS** — все 9 доменов чеклистов отобраны и привязаны к `plan.md §3` и `T042`.

---

## Commercial / Business Plan Alignment

- **Plan files loaded**: `none` (expected `docs/business-plan.md` or `specs/001-init/business-plan-waiver.md`).
- **Focus/hard laws checked**: `n/a` (waiver deferred to implementation task `T005`).
- **Findings**: **No plan — CRITICAL/HIGH (`D1`)**. Необходимо оформить `specs/001-init/business-plan-waiver.md` на этапе планирования до перехода к `/speckit.review` и `/speckit.implement`.

---

## Unmapped Tasks

* `T005` (`Create business-plan-waiver.md`) — относится к pre-planning gate (Принцип VII-B), не должна быть задачей реализации. Остальные 41 задача (`T001–T004`, `T006–T042`) трассируются на требования `spec.md` и архитектурные/операционные контракты `plan.md`.

---

## Metrics

- **Total Requirements**: 16 (12 FR + 4 NFR)
- **Total Tasks**: 42
- **Coverage % (requirements with >= 1 task)**: 100%
- **RTM Test Case Coverage %**: 100%
- **Ambiguity count**: 0 (vague adjectives = 0, unresolved placeholders = 0)
- **Duplication count**: 0
- **CRITICAL count**: 2 (`D1`, `G1`)
- **HIGH count**: 3 (`D2`, `I1`, `M1`)
- **MEDIUM count**: 2 (`F1`, `C1`)
- **LOW count**: 1 (`F2`)

---

## Resolution Log (2026-12-04)

All 7 actionable findings (`D1`, `G1`, `D2`, `I1`, `M1`, `F1`, `C1`) were accepted and resolved prior to implementation:
- **D1 (CRITICAL) — RESOLVED**: Created `specs/001-init/business-plan-waiver.md`, updated `plan.md §3` (`VII-B: PASS (Waiver Filed)`), and closed `T005` as a pre-planning check.
- **G1 (CRITICAL) — RESOLVED**: Added explicit fan-in dependencies `T009 + T015 + T016 + T017 + T023 → T025` in `tasks.md` to prevent parallel write races on `announcements/route.ts` and `tickets/[token]/route.ts`.
- **D2 (HIGH) — RESOLVED**: Reclassified 001-init in `plan.md §3`, `research.md §4`, and `business-plan-waiver.md` as a **Phase 0 Commercial Validation Experiment** with `--override-gate: 5 working days` and voluntary `A-04` disposal protocol.
- **I1 (HIGH) — RESOLVED**: Exact-pinned `payload` and `@payloadcms/*` to `"3.94.2"` (no `^`/`>=`) in `plan.md`, `research.md`, `tasks.md`, and `package.json`, with explicit 2026 GHSA verification in `T002`.
- **M1 (HIGH) — RESOLVED**: Added programmatic SLI metrics (`src/lib/observability/metrics.ts`: `latencyMs`, 5xx counter, `pilot_request_saved_total`, `pilot_notification_failed_total`) in `T011`/`plan.md §6` and down-migration rollback verification in `T008`/`T041`.
- **F1 (MEDIUM) — RESOLVED**: Fixed `15` → `16` behavioral telemetry events in `spec.md` (`FR-11` and `§7`).
- **C1 (MEDIUM) — RESOLVED**: Bounded `expiresInHours` to integer `1..720` hours (up to 30 days) in `spec.md (FR-08)`, `contracts/api-contract.md §4`, and `tasks.md (T025)`.
- **F2 (LOW) — ACKNOWLEDGED**: Design-level auxiliary fields in `data-model.md` kept as-is without conflict.

---

## VERDICT

```yaml
verdict: PASS_AFTER_REMEDIATION
reviewer: analyze
reviewed_at: 2026-12-04T12:10:00Z
remediated_at: 2026-12-04T13:55:00Z
commit: UNCOMMITTED_WORKING_TREE
critical_count: 0
high_count: 0
medium_count: 0
low_count: 1
```
