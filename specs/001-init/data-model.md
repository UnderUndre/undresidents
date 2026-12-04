# Data Model & Schema Evolution Strategy: 001-init

**Date**: 2026-12-04
**Database Engine**: PostgreSQL 16 (via `@payloadcms/db-postgres`)
**Transactional Guarantee**: ACID (Strict synchronous commit for `pilot_requests`; isolated per-session writes for demo entities)

---

## 1. Entity Relationship Overview

```text
[seed / global]                         [isolated by sandboxSessionId (TTL 30m)]
+------------------+                    +--------------------------------------+
|    contacts      | (read-only)        |            demo_tickets              |
+------------------+                    |  PK id, UK ticket_token (128-bit)    |
                                        |  IDX (sandbox_session_id, status)    |
+------------------+                    +--------------------------------------+
|  announcements   | <-- overlay -----> (sandbox_session_id NULL = seed;
|  is_seed (bool)  |                     NOT NULL = session-scoped, max 10)
+------------------+

[confidential B2B PII — admin only]     [zero-PII operational telemetry]
+------------------+                    +--------------------------------------+
|  pilot_requests  |                    |          telemetry_events            |
|  RPO = 0, KVKK   |                    |  16 allowed enum events, TTL 90d     |
+------------------+                    +--------------------------------------+

[transient deduplication — TTL 60s]
+------------------+
| idempotency_keys | (key_hash, scope, status_code, response_json, expires_at)
+------------------+
```

---

## 2. Detailed Entities, Validation Rules & Data Classification

### 2.1. `announcements` (Classification: Public / Synthetic Demo Data)
| Field | Type | Constraints / Validation | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL / UUID` | PK | Уникальный идентификатор. |
| `sandboxSessionId` | `VARCHAR(64)` | Nullable, Indexed | `NULL` для эталонных `seed`-записей; UUID сессии для пользовательских (макс. `10` на сессию). |
| `isSeed` | `BOOLEAN` | Not Null, Default `false` | Защита эталонных записей от удаления/изменения из публичного демо. |
| `titleTr` | `VARCHAR(150)` | `3..150` chars (если `sourceLanguage=tr` или заполнен) | Поддержка UTF-8 турецкой диакритики. |
| `titleRu` | `VARCHAR(150)` | Nullable, `3..150` chars | Если пусто при `ru` интерфейсе → fallback на `titleTr`. |
| `bodyTr` | `TEXT` | `10..2000` chars | Основной текст на турецком. |
| `bodyRu` | `TEXT` | Nullable, `10..2000` chars | Текст на русском. |
| `sourceLanguage` | `ENUM('tr','ru')` | Not Null | Язык оригинала. |
| `isMachineTranslated` | `BOOLEAN` | Not Null, Default `false` | Включает визуальный бейдж `[Демо-автоперевод]`. |
| `isEmergency` | `BOOLEAN` | Not Null, Default `false` | Приоритетный показ на главной жителя. |
| `publishedAt` | `TIMESTAMPTZ` | Not Null, Default `NOW()` | Дата публикации. |
| `expiresAt` | `TIMESTAMPTZ` | Not Null | Автоматически исключает запись из активных аварий при `NOW() > expiresAt`. |
| `sessionExpiresAt` | `TIMESTAMPTZ` | Nullable, Indexed | `NOW() + 30 min` для автоочистки пользовательских записей. |

### 2.2. `contacts` (Classification: Public / Synthetic Demo Data)
| Field | Type | Constraints / Validation | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | PK | Только чтение из публичного контура. |
| `category` | `ENUM('management','security','emergency','utilities')` | Not Null | Категория справочника. |
| `nameTr` / `nameRu` | `VARCHAR(120)` | Not Null | Название службы на TR и RU. |
| `phone` | `VARCHAR(32)` | Not Null | Вымышленный демо-номер для `tel:` ссылки (для экстренных — справочный `112` с дисклеймером). |
| `workingHoursTr` / `workingHoursRu` | `VARCHAR(120)` | Not Null | Часы работы. |
| `isEmergency` | `BOOLEAN` | Not Null, Default `false` | Выделение аварийных служб. |

### 2.3. `demo_tickets` (Classification: Synthetic Demo Data — Strict Zero-PII)
| Field | Type | Constraints / Validation | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | PK | Внутренний ключ (НЕ используется в публичных URL). |
| `ticketToken` | `CHAR(32)` | Unique, Not Null | `crypto.randomBytes(16).toString('hex')` (128 бит энтропии, защита от IDOR). |
| `sandboxSessionId` | `VARCHAR(64)` | Nullable, Indexed | Привязка к сессии (макс. `20` на сессию); `NULL` для `seed`. |
| `isSeed` | `BOOLEAN` | Not Null, Default `false` | Для эталонных тикетов изменения статуса в сессии создают/обновляют session-scoped оверлей либо клонируют 4 стартовых записи при первом визите. |
| `category` | `ENUM('lighting','plumbing','elevator','cleaning','other')` | Not Null | Категория проблемы. |
| `location` | `VARCHAR(80)` | `2..80` chars | Корпус / зона комплекса. |
| `descriptionTr` / `descriptionRu` | `TEXT` | `10..2000` chars (для `sourceLanguage`) | Без полей ФИО/телефона/квартиры. |
| `sourceLanguage` | `ENUM('tr','ru')` | Not Null | Язык подачи. |
| `presetPhotoId` | `ENUM('lamp','leak','elevator','trash')` | Nullable | Ссылка на 1 из 4 статических WebP в `/public/presets/` (`<= 150 KB`). |
| `status` | `ENUM('RECEIVED','IN_PROGRESS','RESPONDED','CLOSED')` | Not Null, Default `'RECEIVED'` | Конечный автомат из 4 статусов. |
| `publicReplyTr` / `publicReplyRu` | `TEXT` | Nullable, `1..2000` chars | Ответ УК + флаг `isReplyMachineTranslated`. |
| `sessionExpiresAt` | `TIMESTAMPTZ` | Nullable, Indexed | `NOW() + 30 min`. |

**State Machine (`DemoTicket.status`)**:
```text
RECEIVED ──► IN_PROGRESS ──► RESPONDED ──► CLOSED
    │                             ▲           │
    └─────────────────────────────┘           │
                                  ▲           │ (reopen allowed in demo)
                                  └───────────┘ (CLOSED → IN_PROGRESS)
```

### 2.4. `pilot_requests` (Classification: Confidential B2B PII — KVKK Protected)
| Field | Type | Constraints / Validation | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | PK | Хранится строго на турецком VPS (`RPO = 0`). |
| `companyOrComplexName` | `VARCHAR(120)` | Not Null, `1..120` chars | Название УК или ЖК. |
| `city` | `VARCHAR(80)` | Not Null, `1..80` chars | Город и страна. |
| `objectCount` | `INTEGER` | Not Null, `1..500` | Количество объектов в управлении. |
| `unitCount` | `INTEGER` | Not Null, `1..50000` | Общее число квартир. |
| `requiredLanguages` | `VARCHAR(64)` | Not Null | Например: `TR,RU` или `TR,RU,EN`. |
| `hasDedicatedOperator` | `BOOLEAN` | Not Null | Наличие выделенного сотрудника на приём заявок. |
| `currentTool` | `VARCHAR(120)` | Not Null, `1..120` chars | Apsiyon / Excel / WhatsApp / др. |
| `needsWhatsappBridge` | `BOOLEAN` | Not Null | Проверка спроса на интеграцию WhatsApp. |
| `primaryPain` | `VARCHAR(1000)` | Nullable, `<= 1000` chars | Ключевая боль УК. |
| `decisionMakerRole` | `VARCHAR(80)` | Not Null, `1..80` chars | Роль заполнившего (Директор / Менеджер / Совет). |
| `pilotTier` | `ENUM('PAID','DISCUSS')` | Not Null | Сильный vs мягкий коммерческий сигнал. |
| `contactName` | `VARCHAR(120)` | Not Null, `1..120` chars | **PII** — маскируется в логах, закрыто от публичного чтения. |
| `contactPhoneOrEmail` | `VARCHAR(120)` | Not Null, `1..120` chars | **PII** — маскируется в логах, закрыто от публичного чтения. |
| `kvkkNoticeVersion` | `VARCHAR(32)` | Not Null | Фиксирует версию текста *Aydınlatma Metni* (`v1.0-2026-12`). |
| `kvkkNoticeAcceptedAt` | `TIMESTAMPTZ` | Not Null | Серверная метка времени согласия. |
| `notificationStatus` | `ENUM('PENDING','SENT','FAILED')` | Not Null, Default `'PENDING'` | Аудит асинхронного оповещения владельца (`EC-9`). |
| `createdAt` | `TIMESTAMPTZ` | Not Null, Default `NOW()` | Срок хранения до 6 месяцев. |

### 2.5. `telemetry_events` (Classification: Internal Operational Telemetry — Zero PII)
| Field | Type | Constraints / Validation | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `BIGSERIAL` | PK | Хранение 90 дней. |
| `sandboxSessionHash` | `CHAR(16)` | Not Null, Indexed | Усечённый SHA-256 хэш `sandboxSessionId` (необратим). |
| `roleMode` | `ENUM('resident','management','landing')` | Not Null | Активный режим. |
| `eventName` | `ENUM` (16 фиксированных значений из `FR-11`) | Not Null | Строгий allowlist, свободный текст запрещён. |
| `language` | `ENUM('ru','tr')` | Not Null | Язык интерфейса в момент события. |
| `createdAt` | `TIMESTAMPTZ` | Not Null, Default `NOW()` | Используется для расчёта `SC-01` (`<= 180s`). |

---

## 3. 4-Phase Expand/Contract Schema Evolution (Constitution Principle X)

Поскольку проект разворачивается с нуля (greenfield), первичная миграция представляет собой чистый **Phase 1 (Expand)**. Для любых последующих изменений схемы во время 10-дневного цикла полевых показов применяется жёсткий 4-фазный протокол:

1. **Phase 1 (Expand — Additive DDL)**:
   * Создаются только новые таблицы и `NULLABLE` колонки либо колонки с `DEFAULT`.
   * Индексы на рабочих таблицах создаются строго через `CREATE INDEX CONCURRENTLY IF NOT EXISTS ...` (например, `idx_demo_tickets_session_status`, `idx_announcements_session_expires`, `idx_idempotency_expires`).
   * Код версии `N` и `N-1` полностью совместимы со схемой.
2. **Phase 2 (Dual-Write & Backfill)**:
   * При изменении формата поля (например, переход `requiredLanguages` из строки в массив) сервисный слой пишет в оба поля, читая из старого; фоновый скрипт переносит исторические строки `pilot_requests`.
3. **Phase 3 (Cutover)**:
   * Чтение переключается на новую колонку после валидации 100% заполненности (`0` регрессий в SLI).
4. **Phase 4 (Contract — Cleanup)**:
   * Удаление устаревших колонок и dual-write адаптеров выносится в отдельную релизную миграцию после завершения окна активных показов. Одношаговые `DROP COLUMN` / `RENAME COLUMN` в продакшне запрещены.
```
