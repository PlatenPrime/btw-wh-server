# API SKU конкурентов (Skus)

Эндпоинты для работы с товарами конкурентов (SKU). Чтение доступно роли USER, создание и обновление — ADMIN, удаление — PRIME.

## Эндпоинты

### GET `/api/skus`

Получение списка SKU с пагинацией и фильтрами по конкуренту и производителю.

**Доступ:** checkAuth + checkRoles(USER).

**Query параметры:**

- `page?: number` — номер страницы, по умолчанию `1`
- `limit?: number` — размер страницы, по умолчанию `10`, максимум `100`
- `konkName?: string` — фильтр по имени-ключу конкурента
- `prodName?: string` — фильтр по имени-ключу производителя
- `search?: string` — регистронезависимый поиск по подстроке в `title`, `productId` **или** `artikul` (спецсимволы regex экранируются)
- `isInvalid?: string` — только `"true"` или `"false"`; фильтр по полю `Sku.isInvalid`
- `notInAnySkugr?: string` — только `"true"` или `"false"`; при `"true"` в выборку попадают только SKU, чей `_id` не встречается ни в одном массиве `Skugr.skus` (пустое объединение всех групп не превращается в `$nin: []`)
- `createdFrom?: string` — дата `YYYY-MM-DD`; в выборку попадают SKU с `createdAt` **не раньше** календарного ключа среза для этой даты (`toSliceDate`, часовой пояс как у срезов)

**Ответ 200:**  
`{ message: string, data: Array<Sku>, pagination: { page, limit, total, totalPages, hasNext, hasPrev } }`.

**Ошибки:** 400 (невалидные query-параметры), 401, 403, 500.

---

### GET `/api/skus/by-skugr/:skugrId`

Получение SKU, входящих в указанную товарную группу (`skugr`): выборка по `_id` из массива `skugr.skus`, с теми же фильтрами и пагинацией, что у `GET /api/skus`.

**Доступ:** checkAuth + checkRoles(USER).

**Параметры пути:**

- `skugrId` — MongoDB ObjectId группы (`Skugr`).

**Query параметры:** те же, что у `GET /api/skus`:

- `page`, `limit`, `konkName`, `prodName`, `search`, `isInvalid`, `createdFrom`, `notInAnySkugr` — те же смыслы, что у `GET /api/skus`. Параметр `notInAnySkugr` в этом маршруте **игнорируется** (состав группы задаётся только массивом `skugr.skus`).

**Ответ 200:**  
`{ message: string, data: Array<Sku>, pagination: { page, limit, total, totalPages, hasNext, hasPrev } }`.  
Если у группы пустой массив `skus`, `data` — пустой массив, `total` — `0`.

**Ошибки:** 400 (невалидный `skugrId` или query), 401, 403, 404 (группа не найдена), 500.

---

### GET `/api/skus/id/:id`

Получение SKU по id.

**Доступ:** checkAuth + checkRoles(USER).

**Запрос:** path-параметр `id` — MongoDB ObjectId.

**Ответ 200:** `{ message: string, data: SkuWithSkugrs }`, где `SkuWithSkugrs` — поля документа `Sku` плюс поле `skugrs`: массив документов `Skugr` (lean), у которых в массиве `skus` встречается `_id` этого SKU; порядок групп — по возрастанию `_id`. Если SKU ни в одной группе не указан, `skugrs` — пустой массив.

**Ошибки:** 400 (невалидный id), 401, 403, 404 (sku не найден), 500.

---

### GET `/api/skus/id/:id/stock`

Получение остатка и цены товара по SKU. По id загружается SKU из коллекции; по полю `konkName` выбирается утилита скрапинга (air, yumi, yumin, sharte, perfect, svbum, partymall, balun2027), которая запрашивает данные по `url` SKU. Ответ всегда в формате `{ stock, price }`. Для partymall `stock` — витринное число упаковок, `price` — цена упаковки. Для svbum и balun2027 `stock` — штуки, `price` — цена за штуку. Это live-опрос сайта конкурента, не данные из срезов. Для idle `air` сервер к витрине не ходит: исход `-1/-1` → 404. Inactive `balun` / `dojdevik` — 400. Дозаполнение срезов — client-ingestion в [sku-slices](sku-slices.md).

**Доступ:** checkAuth + checkRoles(ADMIN).

**Запрос:** path-параметр `id` — MongoDB ObjectId (id SKU).

**Ответ 200:** `{ message: string, data: { stock: number, price: number } }`.

**Ошибки:** 400 (невалидный id или неподдерживаемый / inactive konkName для получения остатков), 401, 403, 404 (sku не найден или товар не найден / данные недоступны), 500.

---

Excel по каталогу (новинки, invalid) перенесён в [API sku-excel-reports](sku-excel-reports.md) (`/catalog/new-since`, `/catalog/invalid`).

---

### DELETE `/api/skus/konk/:konkName/invalid`

**410** `API_TASKS_MIGRATED`, kind `skus.delete-konk-invalid`. Запуск: [apitasks](apitasks.md). Params: `{ konkName }` (`all` допустим). Inactive `konkName` — `failed` у задачи. `all` не удаляет SKU inactive konk.

---

### DELETE `/api/skus/not-in-any-skugr`

**410** `API_TASKS_MIGRATED`, kind `skus.delete-not-in-any-skugr`. Запуск: [apitasks](apitasks.md). Params: опциональные фильтры списка SKU без page/limit.

---

### POST `/api/skus/fix-incorrect-sku-data`

**410** `API_TASKS_MIGRATED`, kind `skus.fix-incorrect-sku-data`. Запуск: [apitasks](apitasks.md). Params: `{ filter, updates }` как раньше в body.

---

### POST `/api/skus`

Создание SKU.

**Доступ:** checkAuth + checkRoles(ADMIN).

**Запрос body:**

- `konkName`: string (обязательно)
- `prodName`: string (обязательно)
- `productId`: string (обязательно), канонический идентификатор вида `{konkLower}-{rawId}` (например `air-12345`), уникальный в коллекции
- `artikul`: string (опционально, по умолчанию `""`) — артикул/код с карточки конкурента
- `btradeAnalog`: string (опционально, по умолчанию `""`)
- `title`: string (обязательно)
- `url`: string (обязательно, валидный URL, уникальный)
- `imageUrl`: string (опционально, по умолчанию `""`)

**Ответ 201:** `{ message: string, data: Sku }`.

**Ошибки:** 400 (валидация, при наличии — поле `errors`), 401, 403, 500.

---

### PATCH `/api/skus/id/:id`

Изменение SKU по id. В body передаются только поля, которые нужно обновить.

**Доступ:** checkAuth + checkRoles(ADMIN).

**Запрос:** path-параметр `id` — MongoDB ObjectId.  
Body: `{ konkName?: string, prodName?: string, productId?: string, artikul?: string, btradeAnalog?: string, title?: string, url?: string, imageUrl?: string }` (при передаче `productId` — тот же формат, что при создании).

**Ответ 200:** `{ message: string, data: Sku }`.

**Ошибки:** 400 (валидация), 401, 403, 404, 500.

---

### DELETE `/api/skus/id/:id`

Удаление SKU по id. При успешном удалении этот `_id` удаляется из массива `skus` **во всех** товарных группах, где он встречался.

**Доступ:** checkAuth + checkRoles(PRIME).

**Запрос:** path-параметр `id` — MongoDB ObjectId.

**Ответ 200:** `{ message: string }`.

**Ошибки:** 400 (невалидный id), 401, 403, 404 (sku не найден), 500.

## Формат Sku

- `_id`: string (MongoDB ObjectId)
- `konkName`: string
- `prodName`: string
- `productId`: string
- `artikul`: string — артикул/код с карточки конкурента; UX: [frontend: sku-artikul](../frontend/sku-artikul.md)
- `btradeAnalog`: string
- `title`: string
- `url`: string
- `imageUrl`: string
- `isInvalid`: boolean — выставляется еженедельным кроном по правилам срезов (см. модуль Skus)
- `createdAt`: Date (ISO строка)
- `updatedAt`: Date (ISO строка)

**Ответ GET `/api/skus/id/:id`:** те же поля, что у `Sku`, и дополнительно `skugrs`: массив объектов группы (`Skugr`) с полями `_id`, `konkName`, `prodName`, `title`, `url`, `isSliced`, `skus`, `createdAt`, `updatedAt` (типы дат — как в JSON API).
