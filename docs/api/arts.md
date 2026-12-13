# API артикулов (Arts)

Модуль управления артикулами. Просмотр списка, по id, по артикулу, по зоне, информация Btrade — USER; обновление лимита, upsert, btrade-stock, экспорт — ADMIN; удаление артикулов без последнего маркера — PRIME.

## Эндпоинты

### GET `/api/arts`

Список артикулов с пагинацией и поиском.

**Доступ:** checkAuth + checkRoles(USER).

**Запрос:** query — `page` (number, по умолчанию 1), `limit` (1–100, по умолчанию 10), `search` (string, опционально; поиск по `artikul`, `prodName`, `nameukr`, `namerus`, `bar`).

**Ответ 200:** `{ data: Array<Art>, total: number, page: number, totalPages: number }`.

**Ошибки:** 400 (невалидные query), 401, 403, 500.

---

### GET `/api/arts/zone/:zone`

Артикулы по зоне.

**Доступ:** checkAuth + checkRoles(USER).

**Запрос:** path `zone` — строка.

**Ответ 200:** `{ message: string, data: Array<Art> }` или аналог.

**Ошибки:** 400, 401, 403, 500.

---

### GET `/api/arts/id/:id`

Артикул по id.

**Доступ:** checkAuth + checkRoles(USER).

**Запрос:** path `id` — MongoDB ObjectId.

**Ответ 200:** при найденном — `{ exists: true, message: string, data: Art }`; при ненайденном — `{ exists: false, message: string, data: null }`.

**Ошибки:** 400 (невалидный id), 401, 403, 500.

---

### GET `/api/arts/artikul/:artikul`

Артикул по номеру артикула.

**Доступ:** checkAuth + checkRoles(USER).

**Запрос:** path `artikul` — строка.

**Ответ 200:** объект с полями exists, message, data (Art или null).

**Ошибки:** 400, 401, 403, 500.

---

### GET `/api/arts/btrade/:artikul`

Информация по артикулу из Btrade.

**Доступ:** checkAuth + checkRoles(USER).

**Запрос:** path `artikul` — строка.

**Ответ 200:** объект с данными Btrade (структура зависит от контроллера).

**Ошибки:** 400, 401, 403, 404, 500.

---

### PATCH `/api/arts/:id/limit`

Обновление лимита артикула.

**Доступ:** checkAuth + checkRoles(ADMIN).

**Запрос:** path `id` — MongoDB ObjectId. Body: `{ limit: number }` (неотрицательное).

**Ответ 200:** обновлённый документ Art.

**Ошибки:** 400 (валидация), 401, 403, 404 (артикул не найден), 500.

---

### PATCH `/api/arts/:id`

Частичное обновление артикула.

**Доступ:** checkAuth + checkRoles(ADMIN).

**Запрос:** path `id` — MongoDB ObjectId. Body: `{ limit?: number, prodName?: string, bar?: string, boxbar?: string }` — хотя бы одно поле.

**Ответ 200:** обновлённый документ Art.

**Ошибки:** 400 (валидация), 401, 403, 404, 500.

---

### POST `/api/arts/upsert`

Массовое создание/обновление артикулов.

**Доступ:** checkAuth + checkRoles(ADMIN).

**Запрос body:** массив объектов: `artikul` (string), `zone` (string), опционально `prodName` (string), `nameukr`, `namerus`, `limit` (number), `marker` (string), `abc` (string), `bar` (string), `boxbar` (string). Минимум один элемент.

**Ответ 200:** `{ message: string, result: ... }`.

**Ошибки:** 400 (валидация, поле `errors`), 401, 403, 500.

---

### PATCH `/api/arts/:artikul/btrade-stock`

Обновление btradeStock для одного артикула.

**Доступ:** checkAuth + checkRoles(ADMIN).

**Запрос:** path `artikul` — строка.

**Ответ 200:** объект с сообщением и данными (структура из контроллера).

**Ошибки:** 400, 401, 403, 404, 500.

---

### POST `/api/arts/btrade-stock/update-all`

**410** `API_TASKS_MIGRATED`, kind `arts.btrade-stock-update-all`. Запуск: [apitasks](apitasks.md). Params: `{}`.

---

### GET `/api/arts/export`

**410** `EXCEL_JOBS_MIGRATED`, kind `arts-export`. Выгрузка: [excel-jobs](excel-jobs.md). Колонки включают `Штрихкод` (`bar`) и `Штрихкод коробки` (`boxbar`).

---

### GET `/api/arts/export-with-stocks`

**410** `EXCEL_JOBS_MIGRATED`, kind `arts-export-with-stocks`. Колонки включают `Штрихкод` и `Штрихкод коробки`.

---

### GET `/api/arts/export-keys`

**410** `EXCEL_JOBS_MIGRATED`, kind `arts-export-keys`. Key-колонки включают `bar` и `boxbar`.

---

### DELETE `/api/arts/without-latest-marker`

**410** `API_TASKS_MIGRATED`, kind `arts.delete-without-latest-marker`. Запуск: [apitasks](apitasks.md). Params: `{}`.
