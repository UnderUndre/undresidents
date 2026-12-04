# Test Execution & Regression Suite Plan: 001-resident-portal-demo

**Standard**: ISO/IEC/IEEE 29119-2 (Risk-Based Test Execution Tiers)
**Rule**: `SKIPPED != PASSED`. Любое падение в Smoke Suite блокирует выкатку на турецкий VPS и проведение показов.

---

## 1. Smoke Suite (P0 — Deployment Gate, `<= 15 минут`)
Запускается на каждом деплое в staging/production VPS и за 30 минут до начала дня живых показов.

| Order | TC ID | Focus | Target Time |
| :---: | :--- | :--- | :---: |
| 1 | `TC-RPD-001` | Role switcher & persistent `DEMO` banner | 1 min |
| 2 | `TC-RPD-002` | RU ↔ TR context-preserving switch & Turkish charset | 1.5 min |
| 3 | `TC-RPD-009` | Zero-PII `DemoTicket` creation + WebP preset + `128-bit` token | 2 min |
| 4 | `TC-RPD-012` | Management reply + hybrid translation + `Preview as resident` (`SC-01 <= 180s`) | 2.5 min |
| 5 | `TC-RPD-003` | Cross-session isolation (Session A vs Session B) | 2 min |
| 6 | `TC-RPD-011` | Multipart file upload rejection (`HTTP 415`) | 1 min |
| 7 | `TC-RPD-015` | Sequential ID / IDOR attack rejection (`HTTP 404`) | 1 min |
| 8 | `TC-RPD-019` | `PilotRequest` submission + mandatory *KVKK Aydınlatma Metni* | 2 min |
| 9 | `TC-RPD-021` | Unauthorized read block on `PilotRequests` (`HTTP 401/403`) & GraphQL off | 1 min |
| 10 | `TC-RPD-024` | Middleware order: `Idempotency-Key` (60s) vs Rate Limit (`HTTP 429`) | 1 min |

**Exit Criterion**: `10/10 PASSED`, `0` console errors, `0` PII in `stdout` logs.

---

## 2. Sanity Suite (P1 — Pre-Freeze Verification, `<= 40 минут`)
Запускается перед `FEATURE FREEZE` (конец Дня 5) и после любого emergency hotfix во время Такта 2.

- **Cases**: `TC-RPD-004` (Quotas 20/10 → `422`), `TC-RPD-005` (Tampered HMAC cookie), `TC-RPD-006` (Expired emergency BVA), `TC-RPD-010` (7-point BVA + PII field reject), `TC-RPD-013` (Empty translation fallback), `TC-RPD-014` (4-status FSM), `TC-RPD-017` (Announcement BVA & overlay), `TC-RPD-020` (Session reset), `TC-RPD-022` (Notification timeout `> 3000ms` fallback), `TC-RPD-023` (16-event telemetry allowlist & `202` fault), `TC-RPD-025` (Honeypot & Offline form state preservation).
- **Exit Criterion**: `11/11 PASSED`, все 11 автоматизированы в `tests/contract/` и `tests/security/`.

---

## 3. Full Regression, Exploratory & NFR Release Suite (P2/P3 — Pre-Signoff Gate)
Запускается один раз перед `/speckit.qa-signoff` и стартом полевых показов.

- **Functional P2/P3 Cases**: `TC-RPD-007` (Emergency `N=0`), `TC-RPD-008` (Contacts & `tel:`), `TC-RPD-016` (Queue filter `N=0`), `TC-RPD-018` (KVKK 2026/348 Fake-Door).
- **Exploratory Charters (Risk >= 20)**: `EC-CHARTER-01` (30 min), `EC-CHARTER-02` (30 min), `EC-CHARTER-03` (45 min).
- **NFR Benchmarks & Drills**: `NFR-01` (`p95 <= 400ms`, `LCP <= 2.0s`), `NFR-02` (`30 RPS` / `50` sessions), `NFR-03` (`RTO <= 15m` DR drill), `NFR-04` (iPhone Safari + Android Chrome physical pass).
- **Business UAT**: `UAT-001`, `UAT-002`, `UAT-003`.

---

## 4. Defect Report Template (Mandatory for QA Sign-off)

```markdown
### BUG-RPD-[NNN]: [Краткое описание дефекта]
- **Severity**: Blocker / Critical / Major / Minor
- **Environment**: [Turkey VPS / Local Docker | Browser & OS | Viewport]
- **Related TC / Req**: `TC-RPD-XXX` / `FR-XX`
- **Steps to Reproduce**: 1. ... 2. ... 3. ...
- **Actual Result**: ...
- **Expected Result**: ...
- **Level 1 Evidence**: [Exact curl command, HTTP status + JSON body, or sanitized container log snippet]
