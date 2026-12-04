# Business Plan Waiver & Experiment Governance: 001-init

**Feature Slug**: `001-init` (Multilingual Resident Portal Demo)
**Date**: 2026-12-04
**Constitution Gates Addressed**: Principle VII-B (Business Plan Stage) & Principle XI.1 (Experiment Timebox / Disposal)
**Resolves**: `analyze.md` findings `D1` (CRITICAL) and `D2` (HIGH)

---

## 1. Principle VII-B Waiver (Commercial Validation Pre-Business-Plan)

* **Waiver Reason**: Фича `001-init` не является коммерческим запуском биллинга или продакшн-продукта. Это контролируемый **Phase 0 Commercial Validation Experiment** (10-дневные полевые показы 16–20 ЛПР управляющих компаний в Турции), целью которого является сбор первичных поведенческих данных (`PilotRequest`) *для обоснования* последующего полноценного `docs/business-plan.md`.
* **Financial & Legal Exposure Cap**:
  * Инженерный бюджет ограничен 5 рабочими днями (~35–39 часов, 1 разработчик).
  * Затраты на инфраструктуру: 1 VPS в Турции + 0 внешних платных API (MIT-стек).
  * Реальные платежи, биллинг, учёт айдата и ПДн жильцов строго исключены (`Out-of-Scope`).
  * Единственная точка сбора реальных B2B ПДн (`PilotRequest`) закрыта *KVKK Aydınlatma Metni* (Art. 10/11) и локализована в Турции (Art. 9).
* **Exit Gate (Obligation)**: При вердикте `CONTINUE` (`>= 1` подтверждённый пилот с оператором) создание `docs/business-plan.md` становится обязательным блокирующим гейтом ДО планирования боевого Pilot MVP (`002-*`).

## 2. Classification & Override Rationale (Principle XI.1)

* **Classification**: **Phase 0 Product Validation Experiment** (не классический 2-дневный технический R&D-спайк).
* **Timebox Override Justification (`--override-gate: 5 working days`)**:
  * Минимальный двусторонний сценарий («Режим жителя» + «Режим УК» + двуязычность RU/TR + песочная изоляция + KVKK-совместимый сбор `PilotRequest`) физически требует 5 дней, чтобы исключить риск вандализма на живых показах и протестировать конверсию с реальными турецкими ЛПР.
* **Voluntary Mandatory Code Disposal Protocol (`A-04`)**:
  * Несмотря на статус Product Validation Experiment, сохраняется жёсткий протокол утилизации кода: песочная реализация (`sandboxSessionId`, `DemoTickets` без auth/RBAC, локальный симулятор перевода) **запрещена к прямому слиянию в боевую кодовую базу Pilot MVP**. После Такта 2 стенд архивируется исключительно как пресейл-витрина.
