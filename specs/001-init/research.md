# Phase 0 Research & Decision Log: 001-init

**Date**: 2026-12-04
**Standard**: ISO/IEC/IEEE 12207 Decision Management (Constitution Principle XI)

---

## Decision 1: Backend & CMS Foundation (Blank Payload 3 vs. Undreseller Fork vs. Templates/Website vs. PocketBase)

* **Decision**: Поднять чистый проект на **Payload CMS 3 (`3.94.2` exact pin, шаблон `blank`) + Next.js + PostgreSQL 16** и точечно скопировать ровно 4 проверенных инфраструктурных файла из `undreseller` (`rateLimiter.ts`, `clientIp.ts`, конфиг `next-intl`, `Dockerfile`).
* **Rationale**:
  1. Убирает ~40 часов паразитной работы по вырезанию 17 коллекций бронирования, Stripe, 9 фоновых задач и миграций `BL-1703` из `undreseller`.
  2. Исключает риски `templates/website` (`@payloadcms/plugin-form-builder` с историей CVE-2026-105857 и тяжёлого `richtext-lexical` с GHSA-9wh8-6gp5-gx53).
  3. Сохраняет чистую лицензию MIT для дальнейшего white-label бизнеса (в отличие от AGPL-3.0 openMAINT/Zammad/FreeScout, BSL 1.1 Directus и SUL v2.0 MicroRealEstate).
* **Alternatives Considered**:
  * *Прямой форк `undreseller`*: отклонён (расчётная нагрузка ~80 ч не помещается в 5 дней).
  * *Payload `templates/website`*: отклонён (блоговая ментальная модель, лишние плагины и поверхность атаки).
  * *Next.js + PocketBase v0.43.0*: приемлемый запасной план (~28 ч), но требует полной переписки на PostgreSQL при переходе в платный пилот и находится в статусе pre-1.0.
  * *open-condo-software/condo (MIT)*: отклонён для 5-дневного спринта (20+ сервисов, форк Keystone 5, Redis, Django), используется только как справочник доменных моделей для будущего MVP.

## Decision 2: Sandbox Session Isolation Without User Accounts

* **Decision**: Выдавать каждому новому посетителю HTTP-only подписанную HMAC-SHA256 cookie `sandboxSessionId` (UUIDv4 + подпись) и хранить в PostgreSQL только дельту пользовательских записей (`sandboxSessionId IS NOT NULL`), накладывая их на неизменяемые эталонные записи (`isSeed = true`) на уровне выборки.
* **Rationale**: Исключает вандализм между параллельными показами (`EC-1`) без необходимости вводить регистрацию/логин (`Out-of-Scope`), держит размер БД минимальным и позволяет реализовать мгновенный сброс одной командой `DELETE WHERE sandboxSessionId = $1`.
* **Alternatives Considered**:
  * *Общая БД с периодическим сбросом раз в 30 минут*: отклонена (высокий риск, что бот или предыдущий тестировщик испортит экран прямо во время живого показа турецкому директору).
  * *Хранение только в `localStorage` браузера*: отклонено (не проверяет серверную изоляцию, `Idempotency-Key`, реальные HTTP-коды `415/422/429` и мешает сквозной демонстрации на двух устройствах или в разных вкладках).

## Decision 3: Bilingual Demo Content Translation Strategy

* **Decision**: Гибридный детерминированный подход без внешних облачных API перевода: 3 предпереведённых шаблона ответов/объявлений УК + ручные поля `TR`/`RU` + локальная функция симуляции автоперевода (словарь типовых ЖК-фраз с явным бейджем `[Демо-автоперевод]`) + fallback на оригинал (`FR-02`).
* **Rationale**: Нулевой риск отказа сети/лимитов внешнего API на демонстрации, нулевые расходы, нулевая трансграничная передача данных (соблюдение KVKK Art. 9).

## Decision 4: Phase 0 Experiment Governance (ISO/IEC/IEEE 12207 Decision Management)

* **Classification & Timebox**: Классифицировано как **Phase 0 Commercial Validation Experiment** (оформлен `specs/001-init/business-plan-waiver.md` с `--override-gate` на **5 рабочих дней**, ~35–39 инженерных часов) + 1 день QA/Freeze + отдельный 10-дневный цикл полевых показов (Такт 2) без разработки новых фич.
* **Quantitative Verification Metrics**:
  * API Latency: `p95 <= 400 мс`, `p99 <= 800 мс`, мобильный LCP `<= 2.0 с`.
  * Concurrency: `>= 30 RPS` при `50` параллельных изолированных сессиях, потребление RAM контейнером приложения `<= 512 MB`.
  * Security: `0` успешных проходов IDOR, cross-session read и multipart upload (`HTTP 415`).
  * Field Conversion: `>= 1` подтверждённый пилотный объект с оператором на выборке `16–20` квалифицированных ЛПР.
* **Voluntary Disposal Path (MANDATORY DELETION PROTOCOL — A-04)**:
  * Данный репозиторий `resident-portal-demo` является изолированным валидационным прототипом.
  * Прямое слияние или копипаст «сырого» песочного кода (`sandboxSessionId`, `DemoTickets` без реальной auth-модели, локальный симулятор перевода) в боевую ветку продакшн-продукта **строго запрещено**.
  * При вердикте `CONTINUE` после Такта 2 запускается чистый цикл `/speckit.specify` → `/speckit.plan` для боевого Pilot MVP (с реальными сущностями `Complex`, `Unit`, `ResidentMembership`, строгим RBAC и официальным договором *Veri Sorumlusu / Veri İşleyen*), а демо-стенд архивируется исключительно как пресейл-витрина.
```

