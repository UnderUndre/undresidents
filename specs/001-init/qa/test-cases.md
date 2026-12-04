# Formal Test Case Specifications: 001-resident-portal-demo

**Standard**: ISO/IEC/IEEE 29119-3 & 29119-4
**Total Test Cases**: 25 (`TC-RPD-001`..`TC-RPD-025`)
**Distribution**: Positive = `8` (32%) | Negative / Boundary / Security / Fault = `17` (68%)
*(Note: IDs TC-RPD-001..025 cover all 12 FRs and negative security/boundary assertions atomically.)*

---

### TC-RPD-001: Role switcher landing and persistent DEMO disclaimer banner
- **Traceability**: `FR-01`, `T018`
- **Tier**: `[Smoke]`
- **Priority**: `P0`
- **Type**: Functional / UI-UX
- **Technique**: Equivalence Partitioning (EP)
- **Pre-conditions**: Чистая браузерная сессия (cookies очищены), viewport `375x812` (mobile).
- **Test Data**: URL `https://<host>/ru`
- **Execution Steps**:
  1. Открыть `https://<host>/ru`.
  2. Зафиксировать наличие верхнего баннера `DEMO` и отсутствие кнопки его закрытия.
  3. Проверить наличие двух кнопок выбора роли: «Я житель» и «Я представляю управляющую компанию».
  4. Перейти в «Я житель» (`/ru/resident`), затем вернуться и перейти в «Я представляю управляющую компанию» (`/ru/management`).
- **Expected Result**: На всех трёх экранах баннер `DEMO` остаётся видимым (без крестика закрытия) с предупреждением о тестовом характере стенда; обе роли открываются с кодом `HTTP 200` без ошибок консоли.
- **Post-conditions**: Очистить cookies браузера.

---

### TC-RPD-002: Context-preserving RU ↔ TR language switch with Turkish diacritics
- **Traceability**: `FR-02`, `T010`, `T018`
- **Tier**: `[Smoke]`
- **Priority**: `P0`
- **Type**: Functional
- **Technique**: Equivalence Partitioning (EP) & Charset Verification
- **Pre-conditions**: Открыт экран `/ru/resident/announcements` в активной сессии.
- **Test Data**: Строка проверки турецкой диакритики в заголовке/интерфейсе: `İletişim`, `Çağrı`, `Şikayet`, `Arıza`, `Önemli`, `Ücret`, `Bağlantı`.
- **Execution Steps**:
  1. Находясь на `/ru/resident/announcements`, нажать переключатель языка `TR`.
  2. Проверить текущий URL и отображение всех диакритических символов (`ğ`, `ü`, `ş`, `ı`, `ö`, `ç`, `İ`).
  3. Нажать переключатель `RU`.
- **Expected Result**: URL сменился с `/ru/resident/announcements` на `/tr/resident/announcements` (и обратно на `/ru/resident/announcements`) без сброса на главную страницу; ни один турецкий символ не искажён (`mojibake` отсутствует); `0` непереведённых ключей вида `nav.contacts`.
- **Post-conditions**: Нет.

---

### TC-RPD-003: Cross-session isolation between Session A and Session B (Anti-Vandalism & IDOR)
- **Traceability**: `FR-03`, `FR-12`, `T007`, `T015`, `T017`
- **Tier**: `[Smoke]`
- **Priority**: `P0`
- **Type**: Security / Negative
- **Technique**: Decision Table (Session A vs Session B × Ticket/Announcement Read)
- **Pre-conditions**: Два изолированных браузерных контекста: Контекст A (`sandboxSessionId = S_A`) и Контекст B (`sandboxSessionId = S_B`).
- **Test Data**:
  - В Контексте A создаётся `DemoTicket` с текстом `"Тестовая протечка трубы в подвале Блок А"`.
  - В Контексте A создаётся `Announcement` с заголовком `"Вандальный тест сессии А"`.
- **Execution Steps**:
  1. В Контексте A отправить `POST /api/demo/tickets` и записать полученный `ticketToken_A`.
  2. В Контексте A отправить `POST /api/demo/announcements` с указанным заголовком.
  3. В Контексте B выполнить `GET /api/demo/tickets/{ticketToken_A}`.
  4. В Контексте B выполнить `GET /api/demo/announcements` и открыть `/ru/management/tickets`.
- **Expected Result**:
  - Запрос в Контексте B к `GET /api/demo/tickets/{ticketToken_A}` возвращает строго `HTTP 404 Not Found`.
  - В списке объявлений и очереди тикетов Контекста B отсутствуют записи Контекста A (видны только эталонные `seed`-записи).
- **Post-conditions**: Вызвать `POST /api/demo/session/reset` в обоих контекстах.

---

### TC-RPD-004: Sandbox session saturation boundary (N=MAX quotas: 20 DemoTickets / 10 Announcements)
- **Traceability**: `FR-03`, `T015`, `T016`, `T025`
- **Tier**: `[Sanity]`
- **Priority**: `P0`
- **Type**: Boundary / Negative
- **Technique**: Boundary Value Analysis (BVA: `19, 20, 21` for tickets; `9, 10, 11` for announcements)
- **Pre-conditions**: Чистая сессия `S_QUOTA`, Rate Limit настроен/обойдён тестовым временным интервалом (или тест выполняется на интеграционном стенде с `rateLimitBypass` для локального BVA).
- **Test Data**:
  - 21 валидный JSON-запрос `POST /api/demo/tickets` (уникальные `Idempotency-Key`, описание `"Проверка квоты номер 01"`..`"21"`).
  - 11 валидных JSON-запросов `POST /api/demo/announcements` (уникальные `Idempotency-Key`, заголовок `"Объявление 01"`..`"11"`).
- **Execution Steps**:
  1. Создать 20 записей `DemoTicket` последовательно.
  2. Отправить 21-й запрос `POST /api/demo/tickets`.
  3. Создать 10 записей `Announcement` последовательно.
  4. Отправить 11-й запрос `POST /api/demo/announcements`.
- **Expected Result**:
  - Запросы 1..20 (тикеты) и 1..10 (объявления) возвращают `HTTP 201 Created`.
  - 21-й тикет возвращает `HTTP 422 Unprocessable Entity` с телом `{"error":"SANDBOX_QUOTA_EXCEEDED","limit":20,"action":"RESET_DEMO"}`.
  - 11-е объявление возвращает `HTTP 422 Unprocessable Entity` с телом `{"error":"SANDBOX_QUOTA_EXCEEDED","limit":10,"action":"RESET_DEMO"}`.
  - UI показывает баннер достижения лимита с активной кнопкой «Сбросить демо».
- **Post-conditions**: Вызвать `POST /api/demo/session/reset`.

---

### TC-RPD-005: Tampered HMAC cookie sandboxSessionId rejection
- **Traceability**: `FR-03`, `FR-12`, `T007`
- **Tier**: `[Sanity]`
- **Priority**: `P0`
- **Type**: Security / Negative
- **Technique**: Error Guessing / Attack Pattern
- **Pre-conditions**: Сессия A содержит созданный тикет с `ticketToken_A`.
- **Test Data**: Cookie `sandboxSessionId` из Сессии A с изменённым последним символом подписи HMAC (например, `...a8f1` → `...a8f2`).
- **Execution Steps**:
  1. Выполнить `GET /api/demo/tickets/{ticketToken_A}` с поддельной cookie.
- **Expected Result**: Сервер отклоняет поддельную подпись, не отдаёт данные Сессии A, возвращает `HTTP 404 Not Found` и перевыпускает новую чистую cookie `sandboxSessionId`.
- **Post-conditions**: Сбросить Сессию A.

---

### TC-RPD-006: Expired emergency announcement auto-demotion (Time BVA)
- **Traceability**: `FR-04`, `T014`, `T016`, `T019`
- **Tier**: `[Sanity]`
- **Priority**: `P1`
- **Type**: Boundary
- **Technique**: BVA (`expiresAt = NOW - 1s` vs `NOW + 60s`)
- **Pre-conditions**: В БД `seed.ts` засеяно 1 аварийное объявление с `expiresAt = 2026-01-01T00:00:00Z` (просрочено) и 1 активное с `expiresAt = NOW + 24h`.
- **Test Data**: `GET /api/demo/announcements?includeExpired=false` и страница `/ru/resident`.
- **Execution Steps**:
  1. Открыть главную страницу жителя `/ru/resident`.
  2. Проверить список активных аварийных предупреждений в верхнем блоке.
  3. Вызвать `GET /api/demo/announcements?includeExpired=false`.
- **Expected Result**: Просроченное объявление (`2026-01-01`) НЕ отображается как действующее аварийное предупреждение на главной и отсутствует в ответе API с `includeExpired=false`; активное объявление отображается корректно с датой публикации и сроком актуальности.
- **Post-conditions**: Нет.

---

### TC-RPD-007: Empty state N=0 when zero active emergency announcements exist
- **Traceability**: `FR-04`, `EC-3`, `T019`
- **Tier**: `[Regression]`
- **Priority**: `P2`
- **Type**: Boundary / UI-UX
- **Technique**: Boundary Value Analysis (`N=0`)
- **Pre-conditions**: Тестовый стенд / мок ответа `GET /api/demo/announcements?includeExpired=false` возвращает `[]` (либо все аварийные `seed`-объявления имеют истёкший `expiresAt`).
- **Test Data**: `announcements: []`.
- **Execution Steps**:
  1. Открыть `/ru/resident` и `/tr/resident`.
- **Expected Result**: Блок аварийных предупреждений не падает и не остаётся пустым серым прямоугольником; отображается спокойная заглушка «Активных аварийных предупреждений нет» (RU) / «Aktif acil durum uyarısı yok» (TR).
- **Post-conditions**: Восстановить `seed`-данные.

---

### TC-RPD-008: Contacts directory, mobile tel: links and emergency disclaimer
- **Traceability**: `FR-05`, `T014`, `T019`
- **Tier**: `[Regression]`
- **Priority**: `P3`
- **Type**: Functional
- **Technique**: Smoke Positive (EP)
- **Pre-conditions**: Засеяна таблица `contacts` (4 категории: `management`, `security`, `emergency`, `utilities`).
- **Test Data**: Страница `/ru/resident/contacts`.
- **Execution Steps**:
  1. Открыть `/ru/resident/contacts` с мобильного viewport `375px`.
  2. Проверить наличие предупреждения о том, что сайт не является круглосуточной аварийной диспетчерской.
  3. Проверить атрибут `href` кнопки вызова экстренной службы.
- **Expected Result**: Все 4 категории контактов отображаются с часами работы; дисклеймер виден выше списка; кнопки вызова содержат валидный атрибут `href="tel:..."` и имеют размер тач-зоны `>= 44x44px`.
- **Post-conditions**: Нет.

---

### TC-RPD-009: Happy-path Zero-PII DemoTicket creation with static WebP preset
- **Traceability**: `FR-06`, `FR-07`, `T004`, `T016`, `T020`
- **Tier**: `[Smoke]`
- **Priority**: `P0`
- **Type**: Functional
- **Technique**: Equivalence Partitioning (EP)
- **Pre-conditions**: Открыта форма `/ru/resident/tickets/new` в чистой сессии.
- **Test Data**:
  - `category`: `"lighting"`
  - `location`: `"Блок A, 3 этаж"`
  - `description`: `"Перегорела лампа на лестничной площадке у лифта."` (48 символов)
  - `presetPhotoId`: `"lamp"`
- **Execution Steps**:
  1. Убедиться визуально, что в DOM формы отсутствуют `<input>` для имени, телефона, email и номера квартиры, а подсказка «Демо-режим: не вводите реальные ФИО и телефоны» отображена.
  2. Заполнить поля тестовыми данными и выбрать пресет `lamp.webp`.
  3. Нажать «Отправить».
- **Expected Result**:
  - API возвращает `HTTP 201 Created` с `ticketToken`, соответствующим регулярному выражению `^[0-9a-f]{32}$` (128 бит).
  - Происходит редирект на `/ru/resident/tickets/<ticketToken>`.
  - На странице статуса отображаются статус `RECEIVED`, выбранное фото `lamp.webp` и текст обращения.
- **Post-conditions**: Вызвать `POST /api/demo/session/reset`.

---

### TC-RPD-010: DemoTicket description length 7-point BVA and strict PII field rejection
- **Traceability**: `FR-06`, `T016`, `T021`
- **Tier**: `[Sanity]`
- **Priority**: `P1`
- **Type**: Boundary / Negative
- **Technique**: BVA (`0, 9, 10, 11, 1000, 1999, 2000, 2001` chars) + Error Guessing
- **Pre-conditions**: Активная сессия `sandboxSessionId`.
- **Test Data**:
  - Границы длины `description`: `""` (0), `"123456789"` (9), `"1234567890"` (10), `"a".repeat(2000)` (2000), `"a".repeat(2001)` (2001).
  - Запрещённый payload с PII-полем: `{"category":"lighting","location":"Block A","description":"Valid text 12345","sourceLanguage":"ru","presetPhotoId":null,"phone":"+905551112233"}`.
- **Execution Steps**:
  1. Отправить `POST /api/demo/tickets` для каждой из длин описания.
  2. Отправить `POST /api/demo/tickets` с дополнительным полем `phone`.
- **Expected Result**:
  - Длины `0`, `9`, `2001` возвращают `HTTP 400 Bad Request` с ошибкой поля `description`.
  - Длины `10` и `2000` возвращают `HTTP 201 Created`.
  - Запрос с лишним полем `phone` отклоняется `zod.strict()` с кодом `HTTP 400 Bad Request` (строка в БД не создаётся).
- **Post-conditions**: Вызвать `POST /api/demo/session/reset`.

---

### TC-RPD-011: Multipart binary file upload rejection on DemoTicket endpoint (HTTP 415)
- **Traceability**: `FR-06`, `EC-8`, `T009`, `T016`, `T021`
- **Tier**: `[Smoke]`
- **Priority**: `P0`
- **Type**: Security / Negative
- **Technique**: Error Guessing / Attack Pattern
- **Pre-conditions**: Активная сессия `sandboxSessionId`.
- **Test Data**: `curl -X POST -F "file=@test.jpg" -F "description=Test upload attack" https://<host>/api/demo/tickets` (Content-Type: `multipart/form-data`) и `Content-Type: image/svg+xml`.
- **Execution Steps**:
  1. Отправить `multipart/form-data` запрос с изображением на `POST /api/demo/tickets`.
  2. Отправить запрос с `Content-Type: image/svg+xml` на `POST /api/demo/tickets`.
- **Expected Result**: Оба запроса немедленно отклоняются на шаге 1 middleware с кодом `HTTP 415 Unsupported Media Type` и телом `{"error":"FILE_UPLOAD_DISABLED_IN_DEMO"}`; никакие временные файлы на диск сервера не записываются.
- **Post-conditions**: Нет.

---

### TC-RPD-012: Hybrid translation workflow (3 templates + simulated auto-translation badge) in Management Mode
- **Traceability**: `FR-02`, `FR-08`, `T023`, `T025`, `T028`
- **Tier**: `[Smoke]`
- **Priority**: `P0`
- **Type**: Functional
- **Technique**: Equivalence Partitioning (EP)
- **Pre-conditions**: В сессии A существует созданный `DemoTicket` в статусе `RECEIVED`. Открыт `/tr/management/tickets`.
- **Test Data**:
  - Быстрый шаблон №1: TR `"Teknisyen atandı, yarın saat 10:00'da kontrol edecektir."` ↔ RU `"Мастер назначен, проверит завтра в 10:00."`
  - Флаг `isReplyMachineTranslated: true`.
- **Execution Steps**:
  1. Открыть карточку `DemoTicket` в очереди УК.
  2. Выбрать шаблон №1 (или ввести текст на TR и нажать «Симулировать автоперевод TR ↔ RU»).
  3. Сменить статус на `RESPONDED` и сохранить (`PATCH /api/demo/tickets/{token}`).
  4. Нажать `Preview as resident` и переключить язык на `RU`.
- **Expected Result**: `PATCH` возвращает `HTTP 200 OK`; в `Preview as resident` на `RU` отображается русский текст ответа с видимой меткой `[Демо-автоперевод]` и раскрывающимся блоком текста оригинала на турецком языке.
- **Post-conditions**: Вызвать `POST /api/demo/session/reset`.

---

### TC-RPD-013: Missing translation fallback to original language (EC-4)
- **Traceability**: `FR-02`, `EC-4`, `T019`, `T025`, `T029`
- **Tier**: `[Sanity]`
- **Priority**: `P1`
- **Type**: Negative / Boundary
- **Technique**: Decision Table (`bodyTr` filled × `bodyRu` empty × UI locale `ru`)
- **Pre-conditions**: Открыта форма `/tr/management/announcements/new`.
- **Test Data**: `titleTr: "Asansör Bakımı"`, `bodyTr: "B blok asansörü bugün 14:00 - 16:00 arası bakımdadır."`, `titleRu: ""`, `bodyRu: ""`, `sourceLanguage: "tr"`, `expiresInHours: 24`.
- **Execution Steps**:
  1. Опубликовать объявление, оставив русские поля пустыми.
  2. Перейти в `/ru/resident/announcements`.
- **Expected Result**: Новое объявление отображается первым в списке (поверх `seed`); пользователь с русским интерфейсом видит оригинальный турецкий текст с заметной плашкой «Ожидает перевода / Текст на языке оригинала (TR)» без пустых полей и `undefined`.
- **Post-conditions**: Вызвать `POST /api/demo/session/reset`.

---

### TC-RPD-014: DemoTicket 4-state FSM valid and invalid transitions
- **Traceability**: `FR-07`, `FR-08`, `T025`, `T032`
- **Tier**: `[Sanity]`
- **Priority**: `P1`
- **Type**: Functional / Negative
- **Technique**: State Transition Testing
- **Pre-conditions**: Создан `DemoTicket` в статусе `RECEIVED` в сессии A.
- **Test Data**:
  - Валидная цепочка: `RECEIVED → IN_PROGRESS → RESPONDED → CLOSED → IN_PROGRESS` (reopen).
  - Невалидные статусы: `"ASSIGNED"`, `"DELETED"`, `""`.
- **Execution Steps**:
  1. Последовательно выполнить `PATCH /api/demo/tickets/{token}` по валидной цепочке статусов.
  2. Отправить `PATCH /api/demo/tickets/{token}` с `status: "ASSIGNED"`.
- **Expected Result**: Все 4 валидных перехода возвращают `HTTP 200 OK` и обновляют статус в БД; попытка передать невалидный статус `"ASSIGNED"` отклоняется Zod с кодом `HTTP 400 Bad Request` без изменения текущего статуса в БД.
- **Post-conditions**: Вызвать `POST /api/demo/session/reset`.

---

### TC-RPD-015: Sequential ID enumeration / IDOR guessing attack on ticket status endpoint
- **Traceability**: `FR-07`, `FR-12`, `EC-2`, `T017`, `T038`
- **Tier**: `[Smoke]`
- **Priority**: `P0`
- **Type**: Security / Negative
- **Technique**: Attack Guessing (OWASP API1:2023 BOLA/IDOR)
- **Pre-conditions**: В БД существуют записи `DemoTickets` с `id = 1, 2, 3, 4`.
- **Test Data**: URL-токены: `"1"`, `"DEMO-104"`, `"00000000000000000000000000000001"`, `"../admin"`.
- **Execution Steps**:
  1. Выполнить `GET /api/demo/tickets/{value}` для каждого из 4 тестовых значений.
- **Expected Result**: Все 4 запроса возвращают единый ответ `HTTP 404 Not Found` без раскрытия внутренней структуры БД, стектрейсов или подтверждения существования записей.
- **Post-conditions**: Нет.

---

### TC-RPD-016: Management Ticket Queue filtering and Empty State (N=0)
- **Traceability**: `FR-08`, `EC-7`, `T028`
- **Tier**: `[Regression]`
- **Priority**: `P2`
- **Type**: Boundary / UI-UX
- **Technique**: Equivalence Partitioning + BVA (`N=0`)
- **Pre-conditions**: Открыта очередь `/ru/management/tickets` в чистой сессии (4 эталонных тикета; ни одного в статусе `CLOSED` с категорией `elevator`).
- **Test Data**: Фильтр `status = CLOSED` + `category = elevator`.
- **Execution Steps**:
  1. Применить фильтр `status = CLOSED` и `category = elevator`.
  2. Проверить отображение заглушки.
  3. Нажать кнопку «Сбросить фильтры».
- **Expected Result**: При нуле совпадений выводится заглушка «По выбранному фильтру обращений нет» и кнопка «Сбросить фильтры»; после нажатия кнопки все 4 эталонных тикета снова отображаются.
- **Post-conditions**: Нет.

---

### TC-RPD-017: Announcement creation field boundaries (title 3..150, body 10..2000) and overlay ordering
- **Traceability**: `FR-04`, `FR-08`, `T025`, `T029`, `T032`
- **Tier**: `[Sanity]`
- **Priority**: `P1`
- **Type**: Boundary / Negative
- **Technique**: BVA (`title: 2, 3, 150, 151`; `body: 9, 10, 2000, 2001`)
- **Pre-conditions**: Активная сессия A.
- **Test Data**: JSON-запросы `POST /api/demo/announcements` на границах длин `titleTr` и `bodyTr`.
- **Execution Steps**:
  1. Отправить запросы с `titleTr` длиной `2` и `151` символ → проверить ответ.
  2. Отправить запросы с `bodyTr` длиной `9` и `2001` символ → проверить ответ.
  3. Отправить валидный запрос (`titleTr` = `3` симв., `bodyTr` = `10` симв.) → выполнить `GET /api/demo/announcements`.
- **Expected Result**: Невалидные границы возвращают `HTTP 400 Bad Request`; валидный запрос возвращает `HTTP 201 Created`, и новое объявление стоит на позиции `[0]` перед эталонными `seed`-записями.
- **Post-conditions**: Вызвать `POST /api/demo/session/reset`.

---

### TC-RPD-018: Transparent KVKK 2026/348 Fake-Door modal and redirect to PilotRequest
- **Traceability**: `FR-09`, `T027`
- **Tier**: `[Regression]`
- **Priority**: `P2`
- **Type**: Functional / Compliance
- **Technique**: Equivalence Partitioning (EP)
- **Pre-conditions**: Открыт первый экран режима УК (`/ru/management`).
- **Test Data**: Кнопка «Закрытые уведомления по долгам (KVKK 2026/348)».
- **Execution Steps**:
  1. Нажать кнопку «Закрытые уведомления по долгам (KVKK 2026/348)».
  2. Проверить текст открывшегося модального окна.
  3. Нажать кнопку «Обсудить в пилоте» внутри модалки.
- **Expected Result**: Модалка прямо указывает, что функция демонстрационная и подключается в пилоте после назначения оператора (без обещаний «уже готово» и без отображения публичного списка должников); кнопка переводит фокус/прокрутку на форму `PilotRequest`; отправлено событие телеметрии `fake_door_clicked`.
- **Post-conditions**: Нет.

---

### TC-RPD-019: PilotRequest Decision Table (KVKK Aydınlatma Metni consent + quantized field validation)
- **Traceability**: `FR-10`, `T022`, `T026`, `T030`, `T031`
- **Tier**: `[Smoke]`
- **Priority**: `P0`
- **Type**: Functional / Negative / Compliance
- **Technique**: Decision Table (KVKK checkbox × `objectCount` × `unitCount` × `pilotTier`) + BVA (`objectCount: 0, 1, 500, 501`; `unitCount: 0, 1, 50000, 50001`)
- **Pre-conditions**: Открыта форма `PilotRequest` на первом экране `/tr/management` (видна без прокрутки).
- **Test Data**:
  - Case A (Valid PAID): `companyOrComplexName: "Highlife Test Yönetimi"`, `city: "Mersin, Turkey"`, `objectCount: 3`, `unitCount: 240`, `requiredLanguages: ["TR","RU"]`, `hasDedicatedOperator: true`, `currentTool: "Apsiyon"`, `needsWhatsappBridge: true`, `primaryPain: "Duyuru çevirisi"`, `decisionMakerRole: "Müdür"`, `pilotTier: "PAID"`, `contactName: "Mehmet Demir"`, `contactPhoneOrEmail: "+90 555 010 2030"`, `kvkkNoticeAccepted: true`, `kvkkNoticeVersion: "v1.0-2026-12"`.
  - Case B (No KVKK): те же данные, но `kvkkNoticeAccepted: false`.
  - Case C (Out of bounds): `objectCount: 0`, `unitCount: 50001`, `primaryPain: "x".repeat(1001)`.
- **Execution Steps**:
  1. В UI убедиться, что кнопка отправки неактивна при снятом чекбоксе *Aydınlatma Metni*, и проверить отправку Case B напрямую в API.
  2. Отправить Case C в API.
  3. Отправить Case A через UI.
- **Expected Result**:
  - Case B и Case C возвращают `HTTP 400 Bad Request`; в БД ничего не записано.
  - Case A возвращает `HTTP 201 Created` с `{"accepted":true,"referenceId":"PR-..."}`; в таблице `pilot_requests` сохранена ровно 1 запись с серверным UTC `kvkkNoticeAcceptedAt` и `kvkkNoticeVersion = "v1.0-2026-12"`.
- **Post-conditions**: Удалить тестовую строку `PR-...` из `pilot_requests` через админ-скрипт очистки тестового стенда.

---

### TC-RPD-020: Manual session reset cleans sandbox delta without touching seed or PilotRequests
- **Traceability**: `FR-03`, `FR-11`, `T034`, `T036`
- **Tier**: `[Sanity]`
- **Priority**: `P1`
- **Type**: Functional / State Transition
- **Technique**: State Transition Testing (`Active Dirty Session → Reset → Clean Seed Session`)
- **Pre-conditions**: В Сессии A создано 2 `DemoTicket`, 1 пользовательское `Announcement` и 1 `PilotRequest`.
- **Test Data**: `POST /api/demo/session/reset`.
- **Execution Steps**:
  1. Нажать «Сбросить демо» (вызывает `POST /api/demo/session/reset`).
  2. Проверить списки `DemoTicket` и `Announcement` в UI.
  3. Проверить таблицу `pilot_requests` и `isSeed = true` записи в БД.
- **Expected Result**: Пользовательские 2 `DemoTicket` и 1 `Announcement` удалены; эталонные `seed`-записи нетронуты; коммерческая заявка `PilotRequest` сохранена в БД.
- **Post-conditions**: Очистить тестовую запись `PilotRequest`.

---

### TC-RPD-021: Unauthorized read blocking on PilotRequests and Payload Local API overrideAccess guard
- **Traceability**: `FR-10`, `FR-12`, `T022`, `T026`, `T031`, `T038`
- **Tier**: `[Smoke]`
- **Priority**: `P0`
- **Type**: Security / Negative
- **Technique**: Decision Table (Anonymous / Resident / Demo-Management vs System Admin × `GET /api/pilot-requests` & Payload REST `/api/pilot-requests`)
- **Pre-conditions**: В таблице `pilot_requests` есть минимум 1 запись с реальными полями `contactName` и `contactPhoneOrEmail`.
- **Test Data**: Неавторизованный запрос и запрос с валидной демо-cookie `sandboxSessionId` в режиме УК.
- **Execution Steps**:
  1. Выполнить `GET /api/pilot-requests` без админ-сессии и с cookie `sandboxSessionId`.
  2. Выполнить `GET /api/telemetry-events` без админ-сессии.
  3. Выполнить `POST /api/graphql` с интроспекцией схемы.
  4. Проверить статическим анализом/контрактным тестом, что все пользовательские вызовы `payload.find/findByID` передают `overrideAccess: false`.
- **Expected Result**: `GET /api/pilot-requests` и `GET /api/telemetry-events` возвращают `HTTP 401/403` без утечки данных; `/api/graphql` возвращает `HTTP 404` (отключён); `0` вызовов Local API в публичных маршрутах без `overrideAccess: false`.
- **Post-conditions**: Нет.

---

### TC-RPD-022: Non-blocking fallback when PilotRequest owner notification times out (> 3000ms)
- **Traceability**: `FR-10`, `NFR-03`, `EC-9`, `T024`, `T026`, `T031`
- **Tier**: `[Sanity]`
- **Priority**: `P0`
- **Type**: Fault Injection / Negative
- **Technique**: Error Guessing (External Dependency Timeout)
- **Pre-conditions**: Канал уведомлений владельца (`pilotAlert.ts`) замокан на задержку `5000 ms` (или `ECONNREFUSED`).
- **Test Data**: Валидный payload `POST /api/pilot-requests` (как в `TC-RPD-019` Case A).
- **Execution Steps**:
  1. Отправить `POST /api/pilot-requests` и замерить время ответа сервера.
  2. Подождать 4 секунды и проверить поле `notificationStatus` в БД `pilot_requests`.
- **Expected Result**:
  - Ответ клиенту `HTTP 201 Created` приходит менее чем за `400 ms` (синхронно после коммита в PostgreSQL, не дожидаясь таймаута уведомления).
  - В БД строка `pilot_requests` сохранена (`RPO = 0`), а через `<= 3500 ms` её статус асинхронно обновляется на `notificationStatus = 'FAILED'`; в логах `stdout` записана структурированная ошибка без PII (`contactName` / `contactPhoneOrEmail` отсутствуют в логе).
- **Post-conditions**: Удалить тестовую строку `pilot_requests` и снять мок задержки.

---

### TC-RPD-023: Telemetry 16-event allowlist, PII scrubbing and fire-and-forget DB fault tolerance
- **Traceability**: `FR-11`, `EC-9`, `T033`, `T034`, `T036`
- **Tier**: `[Sanity]`
- **Priority**: `P1`
- **Type**: Negative / Security / Fault Injection
- **Technique**: Equivalence Partitioning + Error Guessing
- **Pre-conditions**: Активная сессия `sandboxSessionId`.
- **Test Data**:
  - Валидное событие: `{"roleMode":"resident","eventName":"ticket_status_opened_after_reply","language":"ru"}`.
  - Невалидное событие: `{"roleMode":"resident","eventName":"arbitrary_event","language":"ru"}`.
  - Событие с PII: `{"roleMode":"resident","eventName":"contact_opened","language":"ru","email":"test@example.com","text":"secret"}`.
- **Execution Steps**:
  1. Отправить валидное событие → проверить запись в `telemetry_events`.
  2. Отправить невалидное событие и событие с лишними PII-полями.
  3. Сымитировать недоступность таблицы `telemetry_events` и отправить валидное событие.
- **Expected Result**:
  - Валидное событие сохраняется с 16-символьным `sandboxSessionHash` (сырая cookie не сохраняется).
  - Невалидное событие и событие с PII отклоняются схемой (`HTTP 400`, в БД не пишутся).
  - При сбое записи в БД сервер всё равно отвечает `HTTP 202 Accepted` и не ломает UI.
- **Post-conditions**: Снять симуляцию сбоя БД.

---

### TC-RPD-024: Middleware order verification — Idempotency-Key deduplication (60s) vs Rate Limit (5/min)
- **Traceability**: `FR-12`, `EC-5`, `EC-6`, `T006`, `T009`, `T012`
- **Tier**: `[Smoke]`
- **Priority**: `P0`
- **Type**: Negative / Concurrency / Security
- **Technique**: Decision Table (Same `Idempotency-Key` × New `Idempotency-Key` × Request #1..#6)
- **Pre-conditions**: Чистое окно Rate Limiter для тестового IP `203.0.113.10`.
- **Test Data**:
  - Одинаковый ключ `Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000` (2 параллельных запроса).
  - 6 уникальных ключей `Idempotency-Key` в течение 15 секунд с одного IP.
- **Execution Steps**:
  1. Отправить 2 одновременных `POST /api/demo/tickets` с одинаковым `Idempotency-Key`.
  2. Проверить количество созданных записей в БД и совпадение `ticketToken` в обоих ответах.
  3. Отправить ещё 5 запросов `POST /api/demo/tickets` с новыми уникальными `Idempotency-Key` в течение 15 секунд (итого 6 уникальных POST/мин).
- **Expected Result**:
  - Шаг 1: создана ровно `1` запись в `demo_tickets`; оба ответа содержат одинаковый `ticketToken` (повтор с тем же ключом не списал квоту Rate Limit).
  - Шаг 3: 6-й уникальный POST в ту же минуту получает `HTTP 429 Too Many Requests` с заголовком `Retry-After: 60` и телом `{"error":"RATE_LIMIT_EXCEEDED"}`.
- **Post-conditions**: Очистить тестовый IP в лимитере и сбросить сессию.

---

### TC-RPD-025: Honeypot bot trap and Network Error Form State Preservation (EC-6)
- **Traceability**: `FR-12`, `EC-6`, `T009`, `T020`, `T030`
- **Tier**: `[Sanity]`
- **Priority**: `P1`
- **Type**: Security / UI-UX Negative
- **Technique**: Error Guessing
- **Pre-conditions**: Открыта форма `DemoTicket` в браузере (часть B) и активна сессия API (часть A).
- **Test Data**:
  - Часть A (Bot): `POST /api/pilot-requests` с заполненным скрытым полем `"website": "https://spam-bot.example"`.
  - Часть B (Offline): Введён текст `"Сломалась калитка у бассейна"` в форме `/ru/resident/tickets/new`, включён режим `Offline` в DevTools.
- **Execution Steps**:
  1. Выполнить запрос Части A → проверить таблицу `pilot_requests`.
  2. В Части B нажать «Отправить» при отключённой сети → проверить содержимое поля описания и сообщение об ошибке.
- **Expected Result**:
  - Часть A: запрос отклонён (`HTTP 400`), строка в `pilot_requests` не создана, в `stdout` залогировано `bot_blocked`.
  - Часть B: кнопка разблокируется после ошибки сети, введённый текст `"Сломалась калитка у бассейна"` не сброшен, отображается понятная ошибка соединения с возможностью повтора.
- **Post-conditions**: Вернуть браузер в Online.
