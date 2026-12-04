# Preliminary Requirements Traceability Matrix (Draft RTM v2)

**Feature**: `001-init`
**Standard**: ISO/IEC/IEEE 29119-3 & 29119-4
**Updated**: 2026-12-04
**Audit Gate Status**: **PASS** (Gate 2.5 Cleared — Ready for `/speckit.plan` & `/speckit.test-design`)

| Req ID | Тип | Формулировка (Кратко) | Impact (1-5) | Prob (1-5) | Risk Score | Категория риска | Обязательные техники верификации (ISO 29119-4) | Planned Verification Level |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- | :--- | :--- |
| **FR-01** | FR | Переключатель ролей (Житель/УК) и неудаляемый демо-баннер | 3 | 2 | **6** | Medium | Equivalence Partitioning (EP), Smoke UI check | Automated E2E + Manual QA |
| **FR-02** | FR | RU/TR переключение, турецкая диакритика, 3 шаблона, локальный автоперевод и fallback | 4 | 4 | **16** | High | BVA, Charset EP (`ğüşıöçİ`), Empty Translation Fallback Test | Automated Integration + Manual QA |
| **FR-03** | FR | Сессионная изоляция (`sandboxSessionId`), квоты `20/10` (`HTTP 422`), TTL `30 мин` и сброс | 5 | 4 | **20** | **Critical** | Decision Table, State Transition, Multi-Session Exploratory Charter, BVA (`19,20,21` / `9,10,11`), UAT | Integration Test + Manual Security QA |
| **FR-04** | FR | Главная жителя, overlay объявлений поверх `seed`, автоснятие по `expiresAt` и `N=0` | 4 | 3 | **12** | Medium | EP, Time-Boundary BVA (`expiresAt - 1s`, `expiresAt + 1s`), Empty State (`N=0`) | Automated Unit/Integration |
| **FR-05** | FR | Справочник контактов, быстрый вызов и аварийный дисклеймер | 2 | 2 | **4** | Low | Smoke Happy-Path | Manual QA |
| **FR-06** | FR | Zero-PII `DemoTicket` (`10..2000` симв.), `4` WebP-пресета (`<= 150 КБ`), `HTTP 415` на upload | 5 | 3 | **15** | High | BVA (7 точек: `0,9,10,1000,2000,2001`), Negative Multipart Upload (`HTTP 415`), No-PII Fields Check | Automated Integration + Manual QA |
| **FR-07** | FR | 128-битный `ticketToken` и 4 статуса (`RECEIVED`, `IN_PROGRESS`, `RESPONDED`, `CLOSED`) | 5 | 3 | **15** | High | State Transition Machine, IDOR/BOLA Negative Guessing (`HTTP 403/404`) | Automated API Security Test |
| **FR-08** | FR | Очередь УК (фильтры + `N=0`), ответ (`1..2000`), создание объявления (`3..150`/`10..2000`), Preview | 4 | 4 | **16** | High | State Transition, BVA полей, Empty Filter State (`N=0`), Cross-Role Session Consistency | Automated E2E + UAT |
| **FR-09** | FR | Прозрачный fake-door модальный компонент (KVKK 2026/348) с переходом к `PilotRequest` | 3 | 2 | **6** | Medium | EP, Conversion Flow Check | Manual QA + UAT |
| **FR-10** | FR | Форма `PilotRequest` (квантованные поля + *KVKK Aydınlatma Metni*), `HTTP 201` + async fallback `<= 3000 мс` | 5 | 4 | **20** | **Critical** | Decision Table (поля + чекбокс KVKK), State Transition, Fault Injection (Notification Timeout), Exploratory Charter, UAT | Automated Integration + Manual QA |
| **FR-11** | FR | Неблокирующая телеметрия (`16` событий, Zero PII) и таймер `SC-01` (`<= 180 сек`) | 4 | 3 | **12** | Medium | EP, Log Hygiene / PII Leak Negative Audit, Telemetry Write Fault Injection | Automated Integration Test |
| **FR-12** | FR | Серверный Access Control (`overrideAccess: false`), Rate Limit (`<= 5/мин`, `HTTP 429`), Honeypot, `Idempotency-Key` (`60 сек`) | 5 | 5 | **25** | **Critical** | Decision Table (Role × Entity × Action), State Transition, Double-Submit Race Test, Attack Guessing (IDOR/Flood/Bot), UAT | Automated Security Suite + Manual Pen-Test |
| **NFR-01** | NFR | Latency: сервер `p95 <= 400 мс`, `p99 <= 800 мс`, мобильный LCP `<= 2.0 с` | 4 | 3 | **12** | Medium | Load & Performance Benchmark | Automated Benchmark Script |
| **NFR-02** | NFR | Throughput `>= 30 RPS` и `>= 50` параллельных демо-сессий без утечек памяти | 4 | 3 | **12** | Medium | Concurrency Stress Test (50 isolated sessions) | Automated Load Suite |
| **NFR-03** | NFR | Availability `>= 99.5%`, `RTO <= 15 мин`, `RPO = 0` для `PilotRequest` | 5 | 3 | **15** | High | Fault Injection (рестарт контейнера / отвал уведомлений), Backup/Restore Drill | Operational Readiness Drill |
| **NFR-04** | NFR | Мобильная вёрстка `320px–2560px`, тач-зоны `>= 44x44px`, `200%` зум, `reduced-motion` | 3 | 3 | **9** | Medium | Viewport BVA (`320px`, `375px`, `1440px`), Accessibility Audit | Manual Mobile QA |
