# Interface & API Contracts: 001-init

**Date**: 2026-12-04
**Format**: REST JSON over HTTPS (Next.js App Router Route Handlers)
**Global Rules**:
- All mutating endpoints (`POST`, `PATCH`) accept strictly `Content-Type: application/json`. Any `multipart/form-data` or binary upload returns `415 Unsupported Media Type`.
- Mutating public endpoints enforce: `Idempotency-Key` (header, UUIDv4, 60s window) → Honeypot → Rate Limit (`<= 5 POST/min` per IP → `429 Too Many Requests` + `Retry-After: 60`) → Zod Validation (`400 Bad Request`).
- All Payload Local API queries inside route handlers MUST pass `overrideAccess: false` when operating in public/sandbox scope, or execute through explicitly scoped service guards that enforce `sandboxSessionId` equality.

---

## 1. Demo Session Reset
* **Endpoint**: `POST /api/demo/session/reset`
* **Auth / Scope**: Signed `sandboxSessionId` cookie.
* **Behavior**: Удаляет все записи `demo_tickets` и `announcements` с текущим `sandboxSessionId`, перевыпускает чистую сессию с эталонным состоянием.
* **Response**: `200 OK` `{ "reset": true, "sessionIdHash": "a1b2c3d4" }`

---

## 2. Create Demo Ticket (Resident Mode — FR-06, FR-07)
* **Endpoint**: `POST /api/demo/tickets`
* **Headers**: `Content-Type: application/json`, `Idempotency-Key: <uuid-v4>`
* **Request Body**:
```json
{
  "category": "lighting",
  "location": "Block A, Floor 3",
  "description": "Свет на лестничной площадке не включается со вчерашнего вечера.",
  "sourceLanguage": "ru",
  "presetPhotoId": "lamp",
  "website": ""
}
```
* **Constraints**:
  * Запрещены поля `name`, `phone`, `email`, `apartment` (отклоняются `zod.strict()` → `400`).
  * `description`: `10..2000` chars.
  * `presetPhotoId`: `'lamp' | 'leak' | 'elevator' | 'trash' | null`.
* **Responses**:
  * `201 Created`: `{ "ticketToken": "32-hex-chars-128bit", "status": "RECEIVED", "createdAt": "..." }`
  * `400 Bad Request`: `{ "error": "VALIDATION_ERROR", "fields": { ... } }`
  * `415 Unsupported Media Type`: `{ "error": "FILE_UPLOAD_DISABLED_IN_DEMO" }`
  * `422 Unprocessable Entity`: `{ "error": "SANDBOX_QUOTA_EXCEEDED", "limit": 20, "action": "RESET_DEMO" }`
  * `429 Too Many Requests` (`Retry-After: 60`): `{ "error": "RATE_LIMIT_EXCEEDED" }`

---

## 3. Get / Update Demo Ticket (Status Tracking & Management Reply — FR-07, FR-08)
* **GET Endpoint**: `GET /api/demo/tickets/{ticketToken}`
  * **Guard**: Требует совпадения `ticketToken` (ровно 32 hex-символа) **И** соответствия `sandboxSessionId` из подписанной cookie (либо `isSeed === true` для 4 эталонных обращений).
  * **Responses**: `200 OK` (объект `DemoTicket`) | `404 Not Found` (единый ответ на неверный токен или чужую сессию для защиты от enumeration/IDOR).
* **PATCH Endpoint**: `PATCH /api/demo/tickets/{ticketToken}`
  * **Headers**: `Content-Type: application/json`
  * **Request Body**:
```json
{
  "status": "RESPONDED",
  "publicReplyTr": "Elektrikçi yarın saat 10:00'da kontrol edecektir.",
  "publicReplyRu": "Электрик проверит завтра в 10:00.",
  "isReplyMachineTranslated": true
}
```
  * **Responses**: `200 OK` (обновлённый объект) | `400 Bad Request` | `404 Not Found` | `429 Too Many Requests`.

---

## 4. List & Create Announcements (FR-04, FR-08)
* **GET Endpoint**: `GET /api/demo/announcements?includeExpired=false`
  * **Behavior**: Возвращает объединённый список: пользовательские записи текущего `sandboxSessionId` первыми (`ORDER BY publishedAt DESC`), затем `seed`-записи. Если `includeExpired=false`, записи с `expiresAt < NOW()` помечаются/исключаются из активных предупреждений.
* **POST Endpoint**: `POST /api/demo/announcements`
  * **Headers**: `Content-Type: application/json`, `Idempotency-Key: <uuid-v4>`
  * **Request Body**:
```json
{
  "titleTr": "Planlı Su Kesintisi",
  "titleRu": "Плановое отключение воды",
  "bodyTr": "Yarın 10:00 - 12:00 saatleri arasında bakım yapılacaktır.",
  "bodyRu": "",
  "sourceLanguage": "tr",
  "isMachineTranslated": false,
  "isEmergency": true,
  "expiresInHours": 24,
  "website": ""
}
```
  * **Constraints**:
  * `titleTr` / `titleRu`: `3..150` chars (для `sourceLanguage` обязательно; второе поле опционально).
  * `bodyTr` / `bodyRu`: `10..2000` chars (для `sourceLanguage` обязательно; второе поле опционально).
  * `expiresInHours`: целое число от `1` до `720` часов (до 30 дней; по умолчанию `24`).
* **Responses**: `201 Created` | `400 Bad Request` | `422 Unprocessable Entity` (квота `10` объявлений на сессию) | `429 Too Many Requests`.

---

## 5. Submit Commercial Pilot Request (FR-10, KVKK Art. 10)
* **Endpoint**: `POST /api/pilot-requests`
* **Headers**: `Content-Type: application/json`, `Idempotency-Key: <uuid-v4>`
* **Request Body**:
```json
{
  "companyOrComplexName": "Mersin Site Yönetimi Ltd.",
  "city": "Mersin, Turkey",
  "objectCount": 4,
  "unitCount": 320,
  "requiredLanguages": ["TR", "RU"],
  "hasDedicatedOperator": true,
  "currentTool": "Apsiyon + WhatsApp",
  "needsWhatsappBridge": true,
  "primaryPain": "Yabancı sakinlere duyuru çevirisi ve takip zorluğu",
  "decisionMakerRole": "General Manager",
  "pilotTier": "PAID",
  "contactName": "Ahmet Yılmaz",
  "contactPhoneOrEmail": "+90 555 000 0000",
  "kvkkNoticeAccepted": true,
  "kvkkNoticeVersion": "v1.0-2026-12",
  "website": ""
}
```
* **Constraints**: `kvkkNoticeAccepted` MUST be literal `true`; `GET /api/pilot-requests` MUST return `401/403` для любых неадминских запросов.
* **Responses**:
  * `201 Created`: `{ "accepted": true, "referenceId": "PR-...", "nextSteps": "OPERATOR_AND_MATERIALS_CHECK" }` (возвращается синхронно после коммита в PostgreSQL, не дожидаясь результата уведомления владельца `<= 3000ms`).
  * `400 Bad Request` | `429 Too Many Requests`.

---

## 6. Non-Blocking Behavioral Telemetry (FR-11)
* **Endpoint**: `POST /api/demo/telemetry`
* **Request Body**: `{ "roleMode": "resident", "eventName": "contact_opened", "language": "ru" }`
* **Allowlist (16 Events)**: `demo_opened`, `language_changed`, `contact_opened`, `announcement_opened`, `issue_form_started`, `issue_form_completed`, `ticket_status_opened`, `ticket_status_opened_after_reply`, `management_mode_opened`, `ticket_replied`, `ticket_status_changed`, `announcement_created`, `fake_door_clicked`, `pilot_form_started`, `pilot_form_completed`, `paid_pilot_selected`.
* **Behavior**: При любой внутренней ошибке записи возвращает `202 Accepted` (fire-and-forget, клиентский поток никогда не ломается).

---

## 7. Consumer-Driven Contract Testing Expectations
* Автоматический контрактный прогон (`tests/security.spec.ts`) проверяет 100% описанных выше схем и негативных статус-кодов (`400`, `403`, `404`, `415`, `422`, `429`), включая:
  1. Отправку 2 одинаковых `POST /api/pilot-requests` с одним `Idempotency-Key` → 1 строка в БД.
  2. Попытку прочитать `PilotRequests` и чужой `ticketToken` из сессии `B` → `403/404`.
  3. Сбой (timeout > 3000ms) мока уведомления → `POST /api/pilot-requests` всё равно отвечает `201 Created` и фиксирует `notificationStatus: 'FAILED'`.
```

***

### Файл 5: `specs/001-init/quickstart.md`

```markdown
# Tracer Bullet Quickstart: 001-init

**Purpose**: Минимальный сквозной прогон (Interface → Route Handler → Security Guards → Payload Local API → PostgreSQL 16) для валидации вертикального среза на День 1–2 и проверки перед живым показом.

---

## 1. Local Environment Bootstrap (< 5 minutes)

```bash
# 1. Инициализация чистого Payload 3 blank (без website template и plugin-form-builder)
npx create-payload-app@latest resident-portal-demo -t blank --db postgres
cd resident-portal-demo

# 2. Заполнение переменных окружения (.env)
cat << 'EOF' > .env
DATABASE_URI=postgres://demo:demo@127.0.0.1:5432/resident_portal_demo
PAYLOAD_SECRET=<64-hex-random-secret>
SANDBOX_COOKIE_SECRET=<64-hex-random-secret>
CLIENT_IP_SOURCE=proxy
NEXT_PUBLIC_APP_URL=http://localhost:3000
EOF

# 3. Поднятие PostgreSQL 16 и применение первичной миграции + эталонного seed
docker compose up -d postgres
pnpm payload migrate
pnpm tsx src/seed/seed.ts

# 4. Запуск dev-сервера
pnpm dev
```

## 2. Tracer Bullet End-to-End Verification (Manual / Automated Smoke)

Выполнить строго по порядку с мобильного viewport (`375x812`):

1. **QR Entry & Bilingual Switch**:
   * Открыть `http://localhost:3000/ru` → убедиться в наличии красного/жёлтого неудаляемого `DEMO`-баннера и двух кнопок («Я житель» / «Я представляю УК»).
   * Переключить на `TR` → убедиться, что URL сменился на `/tr`, турецкая диакритика (`ğüşıöçİ`) рендерится корректно, горизонтального скролла нет.
2. **Resident Flow (`DemoTicket` Creation)**:
   * Нажать «Я житель» → открыть «Контакты» → вернуться → открыть «Сообщить о проблеме».
   * Убедиться, что полей ФИО/телефона нет, выбрать категорию `lighting`, ввести текст `15` символов, выбрать пресет `lamp.webp`, отправить.
   * Проверить ответ `HTTP 201` и редирект на `/ru/resident/tickets/<32-hex-token>` со статусом `RECEIVED`.
3. **Management Flow (`Reply + Overlay Announcement + Preview`)**:
   * Переключиться в «Режим УК» (`/tr/management`) → убедиться, что на первом экране без скролла видна кнопка «Запросить пилот».
   * Открыть созданный тикет в очереди → сменить статус на `RESPONDED` → нажать шаблон ответа на турецком + кнопку `[Демо-автоперевод]` → сохранить.
   * Нажать `Preview as resident` → переключить на `RU` → увидеть переведённый ответ с бейджем `[Демо-автоперевод]` и оригинал.
4. **Security & Conversion Verification**:
   * Открыть приватную вкладку (новая сессия `B`) и перейти по скопированному URL `/ru/resident/tickets/<32-hex-token>` → ожидаемый результат: `404 Not Found` (сессионная изоляция работает).
   * Заполнить форму `PilotRequest` с отмеченным чекбоксом *Aydınlatma Metni* → ожидаемый результат: `HTTP 201` и строка в таблице `pilot_requests`.
   * Отправить `GET /api/pilot-requests` без админ-сессии → ожидаемый результат: `401/403`.
```

***

### Файл 6: Патч-дополнение для `specs/main/architecture.md`

По шагу 3 из Phase 1 (`/speckit.plan`) ниже готовые строки для добавления в `specs/main/architecture.md` (только append/update без удаления существующих разделов):

```markdown
### Append to `## 2. Topography` (New Technologies & Product Module Paths)

| Component / Path | Technology / Stack | Role & Notes |
| :--- | :--- | :--- |
| `resident-portal-demo/` (isolated spike repo) | Payload CMS 3 (`>= 3.93.0`, `blank`), Next.js 16 (App Router), PostgreSQL 16, `next-intl` (RU/TR), `shadcn/ui`, `zod` | 5-day bilingual (RU/TR) validation prototype for Turkish residential management companies (KVKK-localized VPS, zero `form-builder`/`richtext-lexical`, donor utilities from `undreseller`). |
| `resident-portal-demo/src/collections/` | Payload 3 Collections (`Announcements`, `Contacts`, `DemoTickets`, `PilotRequests`, `TelemetryEvents`) | 5 flat domain schemas with HMAC-signed `sandboxSessionId` isolation and strict `overrideAccess: false`. |
| `resident-portal-demo/src/lib/security/` | TypeScript (`rateLimiter.ts`, `clientIp.ts`, `idempotency.ts`, `guards.ts`) | Deterministic middleware chain (`415` upload block → `Idempotency-Key 60s` → Honeypot → `429` Rate Limit → `422` Sandbox Quota). |

### Append to `## 4. Stage map`

| Feature Slug | Status | Spec / Plan Path | Summary |
| :--- | :--- | :--- | :--- |
| `001-init` | Planned (Gate 2.5 PASS, Phase 0–1 Complete) | `specs/001-init/` | 5-day bilingual (RU/TR) Resident Portal Demo prototype with session-isolated sandbox, transparent KVKK 2026/348 fake-door, and B2B `PilotRequest` capture for 16–20 Turkish decision-maker demos. |
```
