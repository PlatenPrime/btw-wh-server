# API групп товаров конкурента (Skugrs)

Эндпоинты для групп SKU конкурента. Чтение — роль USER, создание и обновление — ADMIN, удаление — PRIME.

## Эндпоинты

### GET `/api/skugrs`

Список групп с пагинацией и фильтрами.

**Доступ:** checkAuth + checkRoles(USER).

**Query-параметры:**

- `page?: number` — страница, по умолчанию `1`
- `limit?: number` — размер страницы, по умолчанию `10`, максимум `100`
- `konkName?: string` — точное совпадение с полем группы
- `prodName?: string` — точное совпадение с полем группы
- `search?: string` — регистронезависимый поиск по подстроке в `title` (спецсимволы regex экранируются)
- `isSliced?: boolean` — фильтр по участию товарной группы в срезах (`true`/`false`)

**Ответ 200:**

```json
{
  "message": "Skugrs retrieved successfully",
  "data": [/* массив Skugr */],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 0,
    "totalPages": 0,
    "hasNext": false,
    "hasPrev": false
  }
}
```

**Ошибки:** 400 (невалидные query), 401, 403, 500.

---

### GET `/api/skugrs/id/:id`

Одна товарная группа: **метаданные без поля `skus`** — в ответе только `_id`, `konkName`, `prodName`, `title`, `url`, `pageUrl`, `isSliced`, `createdAt`, `updatedAt` (см. раздел «Формат Skugr в `data`» и примечание ниже).

**Доступ:** checkAuth + checkRoles(USER).

**Параметры пути:** `id` — ObjectId группы.

**Ответ 200:** `{ message: "Skugr retrieved successfully", data: { ... } }` — объект без ключа `skus`.

**Ошибки:** 400 (невалидный id), 401, 403, 404 (группа не найдена), 500.

---

### POST `/api/skugrs`

Создание группы.

**Доступ:** checkAuth + checkRoles(ADMIN).

**Body (JSON):**

- `konkName`: string (обязательно)
- `prodName`: string (обязательно)
- `title`: string (обязательно)
- `url`: string (обязательно, валидный URL)
- `pageUrl`: string (опционально, по умолчанию `""`) — пустая строка или валидный URL
- `skus`: string[] (опционально, по умолчанию `[]`) — массив MongoDB ObjectId существующих SKU

**Ответ 201:** `{ message, data: Skugr }`.

**Ошибки:** 400 (валидация Zod или несуществующие id в `skus`), 401, 403, 500.

---

### POST `/api/skugrs/id/:id/fill-skus`

**410** `API_TASKS_MIGRATED`, kind `skugrs.fill-skus`. Запуск: [apitasks](apitasks.md). Params: `{ skugrId, maxPages? }`. Для air при idle серверный crawl выключен: задача завершается `CLIENT_INGEST_REQUIRED`, состав групп — клиентский `fill-page`. Inactive `balun` / `dojdevik` — `failed` (`error`: `Competitor is inactive: …`). Результат успешной серверной задачи содержит те же `stats`, что ответ `fill-page`, включая `updatedUrl` — сколько существующих Sku получили новый `url`.

---

### GET `/api/skugrs/client/air/pending`

Очередь всех товарных групп `konkName=air` с непустым `url` для клиентского refill.

**Доступ:** checkAuth + checkRoles(ADMIN).

**Ответ 200:**

```json
{
  "message": "Air client skugr pending retrieved successfully",
  "data": {
    "items": [
      {
        "skugrId": "hex ObjectId",
        "title": "string",
        "url": "string",
        "prodName": "string"
      }
    ]
  }
}
```

**Ошибки:** 401, 403.

---

### POST `/api/skugrs/client/air/id/:id/fill-page`

Одна страница Air-листинга: клиент присылает уже разобранные карточки, сервер аддитивно пишет состав группы. `nextPageUrl` в ответе — следующая страница той же категории или `null` (пустая сетка, конец, либо next не той категории).

**Доступ:** checkAuth + checkRoles(ADMIN).

**Параметры пути:** `id` — ObjectId группы.

**Body (JSON):**

- `sourceUrl`: string (URL) — должен совпадать с `skugr.url`
- `pageUrl`: string (URL) — та же категория: origin и pathname как у группы, query совпадает кроме `page`
- `products`: массив до 200 элементов `{ productId, title, url, imageUrl }` (все строки, `url` и `imageUrl` — абсолютные URL)
- `nextPageUrl`: string (URL) или `null` — кандидат следующей страницы с клиента (`link[rel=next]`)
- `hasListingMarkup`: boolean — на странице была сетка `#us-category-products` / `.us-category-products`

**Ответ 200:**

```json
{
  "message": "Air client skugr page filled successfully",
  "data": {
    "stats": {
      "fetched": 0,
      "dedupedByUrl": 0,
      "skippedAlreadyInGroup": 0,
      "skippedNoProductId": 0,
      "skippedProductIdConflict": 0,
      "skippedNonNewskuManufacturer": 0,
      "promotedFromNewsku": 0,
      "linkedExisting": 0,
      "updatedUrl": 0,
      "created": 0
    },
    "nextPageUrl": null,
    "productsOnPage": 0
  }
}
```

`stats` — те же счётчики, что у `fill-skus`, но только по карточкам этой страницы.

**Ошибки:** 400 (`URL_MISMATCH`, `PAGE_URL_MISMATCH`, `NOT_AIR`, валидация), 404 (группа не найдена), 422 (`PARSE_FAILED` — нет карточек и `hasListingMarkup: false`), 401, 403.

Алиас generic-канала ниже.

---

### GET `/api/skugrs/client/:konkName/pending`

Очередь товарных групп client-ingest (`air`) с непустым `url`. Inactive `balun` / `dojdevik` — 400.

**Ответ 200:** как у Air pending (`items[]` с `skugrId`, `title`, `url`, `prodName`).

**Ошибки:** 400 (неподдерживаемый konk), 401, 403.

---

### POST `/api/skugrs/client/:konkName/id/:id/fill-page`

Одна страница листинга. Поддерживается только `air` (тот же body, что у Air fill-page). Inactive `balun` / `dojdevik` — 400.

**Ответ 200:** `{ stats, nextPageUrl, productsOnPage }`. `nextPageUrl` — следующая страница той же группы после merge query группы, иначе `null`.

**Ошибки:** 400 (`KONK_MISMATCH`, `URL_MISMATCH`, `PAGE_URL_MISMATCH`, неподдерживаемый konk, валидация), 404, 422 (`PARSE_FAILED`), 401, 403.

---

### POST `/api/skugrs/id/:id/clear-skus`

Обнуление массива `skus` у группы. Документы `Sku` в коллекции не удаляются.

**Доступ:** checkAuth + checkRoles(ADMIN).

**Параметры пути:** `id` — ObjectId группы.

**Ответ 200:** `{ message: string, data: Skugr }` — полный DTO группы после обновления (в т.ч. пустой массив `skus`).

**Ошибки:** 400 (невалидный id), 401, 403, 404 (группа не найдена), 500.

---

### PATCH `/api/skugrs/id/:id`

Частичное обновление метаданных группы. Поле `skus` этим методом не меняется.

**Доступ:** checkAuth + checkRoles(ADMIN).

**Параметры пути:** `id` — ObjectId группы.

**Body:** любое сочетание полей:

- `konkName?: string`
- `prodName?: string`
- `title?: string`
- `url?: string` (валидный URL)
- `pageUrl?: string` — пустая строка (очистить) или валидный URL
- `isSliced?: boolean`

Пустой объект допустим: возвращается текущий документ без изменений.

**Ответ 200:** `{ message, data: Skugr }`.

**Ошибки:** 400 (валидация), 401, 403, 404, 500.

---

### DELETE `/api/skugrs/id/:id`

Удаление группы по id. Документы `Sku` не удаляются.

**Доступ:** checkAuth + checkRoles(PRIME).

**Ответ 200:** `{ message: "Skugr deleted successfully" }`.

**Ошибки:** 400 (невалидный id), 401, 403, 404, 500.

---

### DELETE `/api/skugrs/id/:id/with-skus`

Удаление группы по id вместе с документами `Sku`, чьи `_id` перечислены в `skugr.skus`. У остальных товарных групп те же `_id` удаляются из массива `skus` (`$pullAll`), чтобы не оставалось ссылок на уже удалённые SKU.

**Доступ:** checkAuth + checkRoles(PRIME).

**Параметры пути:** `id` — ObjectId группы.

**Ответ 200:** `{ message: string, data: { deletedSkusCount: number, modifiedSkugrsCount: number } }` — сколько документов `Sku` удалено и сколько **других** групп было изменено при очистке пересечений по `skus`.

**Ошибки:** 400 (невалидный id), 401, 403, 404 (группа не найдена), 500.

---

### POST `/api/skugrs/set-is-sliced`

Единоразово проставляет `isSliced: true` всем текущим группам, у которых поле ещё отсутствует.

**Доступ:** checkAuth + checkRoles(ADMIN).

**Body:** не требуется.

**Ответ 200:**

```json
{
  "message": "Skugr isSliced field set successfully",
  "data": {
    "matchedCount": 0,
    "modifiedCount": 0
  }
}
```

**Ошибки:** 401, 403, 500.

---

### POST `/api/skugrs/purge-promoted-from-newsku`

По всем товарным группам с `prodName: "newsku"` убирает из массива `skus` ссылки на карточки, у которых уже другой `prodName`. Документы `Sku` не удаляются и не меняются. В группах остаются только ещё не присвоенные (`prodName: "newsku"`).

**Доступ:** checkAuth + checkRoles(ADMIN).

**Body:** не требуется.

**Ответ 200:**

```json
{
  "message": "Promoted skus purged from newsku groups successfully",
  "data": {
    "groupsTotal": 0,
    "groupsModified": 0,
    "uniqueSkusRemoved": 0,
    "linksRemoved": 0
  }
}
```

Поля `data`: сколько newsku-групп найдено (`groupsTotal`); сколько документов групп изменилось (`groupsModified`); сколько уникальных id SKU вытащено (`uniqueSkusRemoved`); сколько ссылок суммарно убрано по всем группам (`linksRemoved` — один и тот же SKU в двух группах даёт `2`).

**Ошибки:** 401, 403, 500.

## Формат Skugr в `data`

Используется в ответах `GET /api/skugrs` (каждый элемент массива), `POST /api/skugrs`, `PATCH /api/skugrs/id/:id`, `POST /api/skugrs/id/:id/fill-skus`, `POST /api/skugrs/id/:id/clear-skus` (поле `data`).

- `_id`: string (ObjectId)
- `konkName`: string
- `prodName`: string
- `title`: string
- `url`: string
- `pageUrl`: string
- `isSliced`: boolean
- `skus`: string[] (ObjectId в виде строк)
- `createdAt`, `updatedAt`: даты (ISO-строка в JSON)

**`GET /api/skugrs/id/:id`:** те же поля, что в списке выше, **кроме** `skus` — поле в JSON **отсутствует** (не пустой массив).

## Выгрузка списка групп

Excel всех товарных групп: `POST /api/excel-jobs`, kind `skugrs-export`, params `{}`. См. [excel-jobs](excel-jobs.md).

## Отчёты и графики по составу группы (`skus`)

Дневные агрегаты и Excel по остаткам/продажам для списка SKU группы (`skugr.skus`) — модули **sku-sales-reports** и **sku-excel-reports** (роль ADMIN): см. [sku-sales-reports](sku-sales-reports.md), [sku-excel-reports](sku-excel-reports.md) и [миграцию](sku-api-migration.md).
