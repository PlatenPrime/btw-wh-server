# API срезов SKU (Sku Slices)

Сырые ежедневные срезы остатков и цен по SKU конкурентов. Отчёты (продажи, Excel, графики) — в модулях [sku-sales-reports](sku-sales-reports.md), [sku-excel-reports](sku-excel-reports.md), [sku-chart-reports](sku-chart-reports.md). Миграция путей: [sku-api-migration](sku-api-migration.md).

Доступ: checkAuth + checkRoles(ADMIN).

## Эндпоинты

### GET `/api/sku-slices`

**410 Gone.** Legacy дамп дневного Mixed снят. Мониторинг:

- `GET /api/sku-slices/day-status`
- `GET /api/sku-slices/day-invalid`

**Ответ 410:**

```text
{
  message: string,
  errors: Array<{
    code: "SKU_SLICE_DAY_LIST_GONE",
    dayStatus: string,
    dayInvalid: string
  }>
}
```

---

### GET `/api/sku-slices/day-status`

Статус дневного прогона: DayMeta (rotation/stats) + счётчики точек в `sku_slice_months`.

**Query:** `konkName` (string), `date` (YYYY-MM-DD).

**Ответ 200:**

```text
{
  message: string,
  data: {
    konkName: string,
    date: Date (ISO),
    rotationMeta: { cycleDays, dayIndex, dueCount } | null,
    stats: {
      filled: number,
      invalid: number,
      errorCount: number,
      dueTotal?: number,
      abortReason?: string
    } | null,
    pointsTotal: number,
    pointsInvalid: number,
    createdAt?: Date,
    updatedAt?: Date
  }
}
```

**Ошибки:** 400, 401, 403, 500.

---

### GET `/api/sku-slices/day-invalid`

Пагинация invalid точек дня из months + join Sku (замена `isInvalid=true` на старом GET `/`).

**Query:** `konkName`, `date` (YYYY-MM-DD), `page` (default 1), `limit` (default 10, max 100).

**Ответ 200:**

```text
{
  message: string,
  data: {
    konkName: string,
    date: Date (ISO),
    items: Array<{
      productId: string,
      stock: number,
      price: number,
      sku: Sku | null
    }>
  },
  pagination: { page, limit, total, totalPages, hasNext, hasPrev }
}
```

**Ошибки:** 400, 401, 403, 500.

---

### GET `/api/sku-slices/client/air/pending`

Очередь Air SKU для клиентского дозаполнения сегодняшнего среза (календарный день `Europe/Kiev`). В выборку попадают только SKU из групп `Skugr` с `isSliced: true`. Позиция pending, если в `SkuSliceMonth` за сегодня нет ключа дня или `stock === -1` / `price === -1`.

**Ответ 200:**

```text
{
  message: string,
  data: {
    date: Date (ISO),
    items: Array<{
      skuId: string,
      productId: string,
      title: string,
      url: string
    }>
  }
}
```

**Ошибки:** 401, 403, 500.

---

### PUT `/api/sku-slices/client/air/sku/:skuId`

Идемпотентная запись точки сегодняшнего Air в `SkuSliceMonth` из HTML first-party страницы товара. Backend парсит HTML тем же контрактом, что `readAirProductFromHtml`. Канал параллелен серверному scrape: сервер к сайту Air при этом PUT не ходит.

**Path:** `skuId` — валидный ObjectId.

**Body:**

- `sourceUrl` (string, URL) — должен совпадать с `Sku.url` (нормализация: без hash, без завершающего `/` у path)
- `html` (string, 1…2_000_000 символов) — `outerHTML` страницы товара
- `httpStatus` (опционально) — HTTP код main-frame; `404`/`410` пишут `stock: -1`, `price: -1`

**Ответ 200:**

```text
{
  message: string,
  data: {
    status: "saved" | "skipped",
    date: Date (ISO),
    productId: string,
    stock: number,
    price: number
  }
}
```

`saved` — ключ отсутствовал или содержал `-1`; `skipped` — валидное значение уже есть, перезаписи нет.

**Ошибки:** 400 (валидация / не air / не sliced / URL mismatch), 401, 403, 404 (sku не найден), 422 (HTML без валидных stock/price; 404/410 витрины — `saved` с `-1/-1`, не 422), 500.

Алиас generic-канала ниже.

---

### GET `/api/sku-slices/client/:konkName/pending`

Очередь SKU client-ingest (`air`) без валидной точки открытого среза. Те же правила выборки, что у Air pending. Inactive `balun` / `dojdevik` — 400.

**Path:** `konkName` — `air`.

**Ответ 200:** как у Air pending (`date`, `items`, `rotation`).

**Ошибки:** 400 (неподдерживаемый konk), 401, 403, 500.

---

### PUT `/api/sku-slices/client/:konkName/sku/:skuId`

Идемпотентная запись точки открытого среза из HTML first-party страницы. Сервер к витрине не ходит.

**Path:** `konkName`, `skuId` ObjectId.

**Body:**

- `sourceUrl` (string, URL) — совпадает с `Sku.url`
- `html` (string, 1…2_000_000)
- `cart` (опционально) `{ quantity: number ≥ 0, graphqlPrice: number ≥ 0 | null }` — для Air не используется
- `httpStatus` (опционально) — HTTP код main-frame; `404`/`410` пишут `stock: -1`, `price: -1`

404/410 витрины — `saved` с `-1/-1`, не 422. Inactive `balun` / `dojdevik` — 400.

**Ответ 200:** как у Air PUT.

**Ошибки:** 400 (`NOT_CLIENT_INGEST`, `KONK_MISMATCH`, `NOT_SLICED`, `URL_MISMATCH`, валидация), 401, 403, 404, 422 (`PARSE_FAILED`), 500.

---

### GET `/api/sku-slices/sku/:skuId`

Одна точка остатка и цены по SKU на дату (значения из БД, без нормализации для отчётов).

**Path:** `skuId` — валидный ObjectId.

**Query:** `date` (YYYY-MM-DD, обязательно).

**Ответ 200:** `{ message: string, data: { stock: number, price: number } }`.

**Ошибки:** 400, 401, 403, 404, 500.

---

### PATCH `/api/sku-slices/sku/:skuId`

Постановка ApiTask `sku-slices.patch-by-date`: ручная запись `stock`/`price` SKU в `SkuSliceMonth` + rematerialize sales. Режим XOR: либо одна дата `date`, либо диапазон `dateFrom`+`dateTo`, либо массив периодов `periods` (не вместе). Точка дня `days[YYYY-MM-DD]` создаётся или перезаписывается (upsert month-дока при необходимости). `0` и `-1` допустимы. Диапазон / каждый период: `dateFrom` ≤ `dateTo`, максимум 366 календарных дней; для `periods` — суммарно уникальных дней ≤ 366. Пересечения периодов допустимы (дни дедуплицируются). Ответ **202**. Один активный patch на `skuId` (resourceKey). Поллинг: [apitasks](apitasks.md) / [apitasks-frontend](apitasks-frontend.md).

**Path:** `skuId` — валидный ObjectId.

**Body (один день):**

- `date` (string, YYYY-MM-DD, обязательно)
- `stock` (number, finite, обязательно)
- `price` (number, finite, обязательно)

**Body (диапазон):**

- `dateFrom` (string, YYYY-MM-DD, обязательно)
- `dateTo` (string, YYYY-MM-DD, обязательно)
- `stock` (number, finite, обязательно)
- `price` (number, finite, обязательно)

**Body (массив периодов):**

- `periods` (array, min 1, обязательно) — элементы `{ dateFrom, dateTo }` (YYYY-MM-DD)
- `stock` (number, finite, обязательно)
- `price` (number, finite, обязательно)

**Ответ 202:**

```text
{
  message: "Api task accepted",
  data: { taskId, kind: "sku-slices.patch-by-date", status, phase, progress, pollIntervalMs, ... }
}
```

**Результат задачи (`task.result` при `completed`):**

Один день:

```text
{
  productId: string,
  date: Date (ISO),
  stock: number,
  price: number,
  previous: { stock: number, price: number } | null,
  created: boolean
}
```

Диапазон:

```text
{
  productId: string,
  stock: number,
  price: number,
  dateFrom: Date (ISO),
  dateTo: Date (ISO),
  updatedCount: number,
  days: Array<{
    date: Date (ISO),
    previous: { stock: number, price: number } | null,
    created: boolean
  }>
}
```

Периоды:

```text
{
  productId: string,
  stock: number,
  price: number,
  periods: Array<{ dateFrom: Date (ISO), dateTo: Date (ISO) }>,
  updatedCount: number,
  days: Array<{
    date: Date (ISO),
    previous: { stock: number, price: number } | null,
    created: boolean
  }>
}
```

`previous` — прежняя точка, если ключ дня уже был; `null`, если точка создана. `created` — `true`, если точка дня создана этой задачей. `updatedCount` / `days` — по уникальным дням после дедупликации пересечений.

**Ошибки постановки:** 400 валидация; 401; 403; 409 активная задача на тот же skuId; 429 лимит активных задач; 500. Отсутствие SKU / productId — `failed` у задачи (`error`: `Sku not found or sku has no productId`). Inactive SKU (`balun` / `dojdevik`) — `failed` (`error`: `Competitor is inactive: …`).

---

### POST `/api/sku-slices/skugr/:skugrId/run-today`

**410** `API_TASKS_MIGRATED`, kind `sku-slices.skugr-run-today`. Запуск: [apitasks](apitasks.md). Params: `{ skugrId }`. Группа inactive konk — `failed` у задачи, точки дня не пишутся.

---

### GET `/api/sku-slices/sku/:skuId/pack-flips`

Preview pack-flip коррекции одного SKU. Читает полную историю `SkuSliceMonth` без cap периода; `dateFrom`/`dateTo` только помечают дни окна UI (`inWindow`). Срезы не изменяются.

**Path:** `skuId` — валидный ObjectId.

**Query:**

- `dateFrom`, `dateTo` (YYYY-MM-DD, опционально), если оба заданы — `dateFrom` ≤ `dateTo`
- `anchorDates` (опционально) — YYYY-MM-DD через запятую или повтор query-параметра. Без якорей — предложенные соседние дни. С якорями — пересчёт `from`/`to` по подтверждённым дням.

**Ответ 200:**

```text
{
  message: string,
  data: {
    skuId: string,
    konkName: string,
    productId: string,
    suggestedAnchorDates: string[],
    confirmedAnchorDates: string[],
    segments: Array<{
      kind: "inverse" | "ambiguous",
      dateFrom: string,
      dateTo: string,
      factor: number,
      suggestedAnchorDates: string[]
    }>,
    days: Array<{
      date: string,
      from: { stock: number, price: number } | null,
      to: { stock: number, price: number } | null,
      action: "keep" | "rescale" | "anchor" | "skip",
      inWindow: boolean
    }>
  }
}
```

`rescale` — день всё ещё на масштабе пачек: `stock' = stock × k`, `price' = price / k` (или наоборот при обратной инверсии). Движение остатка внутри плато остаётся продажами, движение цены — скидкой. `-1` и дырки: `action: "skip"`. Якоря и дни уже на целевом масштабе не переписываются. Если подтверждённые якоря не совпали с соседями сегмента — сегмент `ambiguous`, `rescale` нет.

**Ошибки:** 400, 401, 403, 404, 500.

---

### POST `/api/sku-slices/sku/:skuId/correct-pack-flip`

Постановка ApiTask `sku-slices.pack-flip.correct`. Сервер заново считает preview от подтверждённых якорей и пишет только дни с `action: "rescale"`. Период не ограничивается окном дат. После записи — rematerialize продаж по `[minPatched, maxPatched+1]`. Ответ **202**. Один активный task этого kind на `skuId`. Поллинг: [apitasks](apitasks.md) / [apitasks-frontend](apitasks-frontend.md). Для inactive SKU задача завершается `failed` с `Competitor is inactive`. Preview/GET истории остаются доступны.

**Path:** `skuId` — валидный ObjectId.

**Body:**

- `anchorDates` (string[], min 1) — YYYY-MM-DD подтверждённых якорных дней

**Ответ 202:**

```text
{
  message: "Api task accepted",
  data: { taskId, kind: "sku-slices.pack-flip.correct", status, phase, progress, pollIntervalMs, ... }
}
```

**Результат задачи (`task.result` при `completed`):**

```text
{
  skuId: string,
  konkName: string,
  productId: string,
  confirmedAnchorDates: string[],
  patches: Array<{
    date: string,
    from: { stock: number, price: number },
    to: { stock: number, price: number }
  }>,
  applied: boolean
}
```

`applied: false` и пустой `patches`, если по якорям нечего писать. Отсутствие SKU / `konkName` / `productId` — `failed` у задачи.

**Ошибки постановки:** 400 валидация; 401; 403; 409 активная задача на тот же skuId этого kind; 429 лимит активных задач; 500.

---

### GET `/api/sku-slices/sku/:skuId/range`

Плотный массив точек среза по SKU за период: по каждому UTC-дню от `dateFrom` до `dateTo` включительно. Пропуски ключа в `data`, а также `-1` в stock/price заполняются forward-fill из последнего валидного значения (warm-start — день до `dateFrom`). До первого валидного среза в периоде — `stock: 0`, `price: 0`. Расчёт продаж не выполняется (см. sales-range).

**Path:** `skuId` — валидный ObjectId.

**Query:** `dateFrom`, `dateTo` (YYYY-MM-DD, обязательно), `dateFrom` ≤ `dateTo`.

**Ответ 200:** `{ message: string, data: Array<{ date: string (ISO), stock: number, price: number }> }` — длина массива = число календарных дней в диапазоне.

**Ошибки:** 400, 401, 403, 404, 500.

---

### POST `/api/sku-slices/band-spike/discover`

Список productId/SKU конкурента, у которых в окне дат остаток был в `[stockMin, stockMax]` и затем вышел из полосы (finite stock вне band). Trailing in-band без exit — не кандидат. Массовой записи нет. Гайд: [frontend: band-spike-correction](../frontend/band-spike-correction.md).

**Тело:**

| Поле     | Тип    | Обязательно | Описание                                 |
| -------- | ------ | ----------- | ---------------------------------------- |
| konkName | string | да          | trim + lowercase                         |
| stockMin | number | да          | ≥ 0, finite; ≤ stockMax                  |
| stockMax | number | да          | ≥ 0, finite                              |
| dateFrom | string | да          | YYYY-MM-DD, UTC, inclusive               |
| dateTo   | string | да          | YYYY-MM-DD, inclusive; диапазон ≤ 93 дня |

**Ответ 200:**

```text
{
  message: string,
  data: {
    konkName: string,
    window: { dateFrom: string, dateTo: string },
    band: { min: number, max: number },
    items: Array<{
      skuId: string | null,
      productId: string,
      title: string | null,
      imageUrl: string | null,
      runs: Array<{ dateFrom: string, dateTo: string, peakStock: number }>
    }>
  }
}
```

`skuId` / `title` — null, если документ Sku для productId не найден. `imageUrl` — null, если Sku нет или `imageUrl` пустой.

**Ошибки:** 400; 401; 403; 500.

---

### POST `/api/sku-slices/sku/:skuId/correct-band-spike`

Клиентский RTL-corrector sandwich-вспышки остатка для любого конкурента: небольшое (`< stockMin`) → `[stockMin, stockMax]` → небольшое. Правый якорь обязателен; левый — только если день с finite stock есть (товар, появившийся сразу в полосе: нет left + валидный right → патч RTL до первого дня run). Не входит в nightly post-pass. Сервер догружает соседей ±1 дня к окну; dump band→small в продажи не берёт; внутри полосы продажи сохраняются (ход справа налево). Сначала preview (`apply: false`), затем confirm (`apply: true`). Гайд: [frontend: band-spike-correction](../frontend/band-spike-correction.md).

**Path:** `skuId` — ObjectId любого SKU с непустым `konkName` и `productId`.

**Тело:**

| Поле     | Тип     | Обязательно        | Описание                                                         |
| -------- | ------- | ------------------ | ---------------------------------------------------------------- |
| dateFrom | string  | да                 | YYYY-MM-DD, UTC, inclusive                                       |
| dateTo   | string  | да                 | YYYY-MM-DD, inclusive, ≥ dateFrom; диапазон ≤ 366 дней           |
| stockMin | number  | да                 | ≥ 0, finite; ≤ stockMax                                          |
| stockMax | number  | да                 | ≥ 0, finite                                                      |
| apply    | boolean | нет, default false | true — запись stock в SkuSliceMonth + materialize sales; preview |

**Ответ 200:**

```text
{
  message: string,
  data: {
    konkName: string,
    productId: string,
    window: { dateFrom: string, dateTo: string },
    band: { min: number, max: number },
    patches: Array<{ date: string, from: number, to: number }>,
    skipped: Array<{
      dateFrom: string,
      dateTo: string,
      reason: "missing-left" | "missing-right" | "not-sandwich-left" | "not-sandwich-right"
    }>,
    applied: boolean
  }
}
```

`applied` — true только если `apply: true` и был хотя бы один патч. Пустые `patches` при непустом `skipped` — не ошибка.

**Ошибки:** 400 валидация или `INACTIVE_COMPETITOR` при `apply: true` на inactive SKU; 401; 403; 404 нет SKU / нет konkName / нет productId; 500. Preview (`apply: false`) для inactive остаётся 200.

---

### POST `/api/sku-slices/stock-bands/:bandId/discover`

Discover кандидатов по сохранённому диапазону ([sku-stock-bands](sku-stock-bands.md)): in-band run + sandwich по `normalMax` (right `≤ normalMax`; left отсутствует или тоже `≤ normalMax`). Старый `POST .../band-spike/discover` без `normalMax` не меняется (exit = stock вне band). Гайд: [frontend: sku-stock-bands](../frontend/sku-stock-bands.md).

**Path:** `bandId` — ObjectId `SkuStockBand`.

**Тело:**

| Поле     | Тип    | Обязательно | Описание                   |
| -------- | ------ | ----------- | -------------------------- |
| dateFrom | string | да          | YYYY-MM-DD, UTC, inclusive |
| dateTo   | string | да          | YYYY-MM-DD; диапазон ≤ 93  |

**Ответ 200:**

```text
{
  message: string,
  data: {
    bandId: string,
    konkName: string,
    window: { dateFrom: string, dateTo: string },
    band: { min: number, max: number, normalMax: number },
    items: Array<{
      skuId: string | null,
      productId: string,
      title: string | null,
      imageUrl: string | null,
      runs: Array<{ dateFrom: string, dateTo: string, peakStock: number }>
    }>
  }
}
```

**Ошибки:** 400; 401; 403; 404 нет band; 500.

---

### POST `/api/sku-slices/stock-bands/:bandId/batch-correct`

Постановка ApiTask `sku-slices.stock-band.batch-correct`: RTL-apply для выбранных `productIds` с `normalMax` из band; прогресс по товарам, один rematerialize на union дат в конце. Ответ **202**. Один активный batch на `bandId` (resourceKey).

**Path:** `bandId` — ObjectId.

**Тело:**

| Поле       | Тип      | Обязательно | Описание      |
| ---------- | -------- | ----------- | ------------- |
| dateFrom   | string   | да          | YYYY-MM-DD    |
| dateTo     | string   | да          | ≤ 366 дней    |
| productIds | string[] | да          | unique, 1…500 |

**Ответ 202:** как `POST /api/apitasks` (`taskId`, `pollIntervalMs`, …).

**Ошибки:** 400; 401; 403; 409 дубль resourceKey; 429 лимит активных задач; 500. Задача на band inactive konk завершается `failed`.

---

### GET `/api/sku-slices/pack-flips`

Список pack-flip аномалий по конкуренту за период. Срезы не изменяются. Детектор сегментов читает полную историю SKU и расширяет плато за пределы окна; в ответ попадают только дни запрошенного диапазона. Каждый день плато — отдельный finding. Auto-apply после ночного cron — только konk из конфига `packFlipAutoApplyKonks` и старый однодневный inverse-детектор.

**Query:**

- `konkName` (string, обязательно) — нормализуется (trim + lowercase)
- `dateFrom`, `dateTo` (YYYY-MM-DD, обязательно), `dateFrom` ≤ `dateTo`

**Ответ 200:**

```text
{
  message: string,
  data: {
    konkName: string,
    dates: string[],
    patched: Array<{
      productId: string,
      skuId: string,
      title: string,
      url: string,
      imageUrl: string,
      kind: "inverse",
      date: string,
      neighborDate: string,
      factor: number,
      from: { stock: number, price: number },
      patched?: { stock: number, price: number },
      segmentDateFrom: string,
      segmentDateTo: string,
      suggestedAnchorDates: string[]
    }>,
    priceOnly: Array<{
      productId: string,
      skuId: string,
      title: string,
      url: string,
      imageUrl: string,
      kind: "price-only",
      date: string,
      neighborDate: string,
      factor: number,
      from: { stock: number, price: number }
    }>,
    ambiguous: Array<{
      productId: string,
      skuId: string,
      title: string,
      url: string,
      imageUrl: string,
      kind: "ambiguous",
      date: string,
      neighborDate: string,
      factor: number,
      from: { stock: number, price: number },
      segmentDateFrom: string,
      segmentDateTo: string,
      suggestedAnchorDates: string[]
    }>
  }
}
```

`dates` — UTC YYYY-MM-DD, inclusive. Пустые массивы findings — скачков нет, не ошибка. Поле `patched` у finding — предлагаемый рескейл, не записан. `segmentDateFrom`/`segmentDateTo` — полное плато, даже если query смотрел один день. `suggestedAnchorDates` — соседние якорные дни сегмента. `skuId` — Mongo `_id` документа Sku (пустая строка, если Sku нет). `imageUrl` — из документа Sku. `url` — страница конкурента. `priceOnly` — скачок только цены при почти неизменном остатке, без патча.

**Ошибки:** 400, 401, 403, 500.

---

### POST `/api/sku-slices/post-corrections/run`

Постановка фоновой задачи post-pass коррекций за календарный диапазон. Синхронно не выполняет коррекцию — создаёт ApiTask `sku-slices.post-corrections.run`; статус и результат — через [apitasks](apitasks.md).

Без `konkName` (cron / полный прогон): pack-flip auto-apply konks (`perfect`), manufacturer rollup по всем konk среза. Band-spike сюда не входит.

С `konkName`: pack-flip только если konk в `packFlipAutoApplyKonks`, иначе только rollup этого конкурента. Inactive `konkName` — 400.

**Тело:**

| Поле     | Тип     | Обязательно        | Описание                                                      |
| -------- | ------- | ------------------ | ------------------------------------------------------------- |
| dateFrom | string  | да                 | YYYY-MM-DD, UTC-сутки, inclusive                              |
| dateTo   | string  | да                 | YYYY-MM-DD, inclusive, не раньше dateFrom; диапазон ≤ 31 день |
| apply    | boolean | нет, default false | true — запись в SkuSliceMonth и rollup; false — dry-run       |
| konkName | string  | нет                | trim + lowercase; скоуп pack-flip/rollup                      |

**Ответ 202:** как `POST /api/apitasks` (`message`, `data.taskId`, `data.kind`, `data.status`, `data.pollIntervalMs`, …).

**Ошибки:** 400 валидация; 401; 403; 409 параллельная задача на тот же resource key (`konk`+даты); 429 лимит активных задач пользователя; 500.

---

### POST `/api/sku-slices/fill-holes/run`

Постановка фоновой задачи: закрыть внутренние дырки `sku_slice_months` за период по всем SKU (optional `konkName`), пересчитать manufacturer rollup, затем sync `Sku.isInvalid`. Синхронно не выполняется — создаёт ApiTask `sku-slices.fill-holes.run`.

**Тело:**

| Поле     | Тип    | Обязательно | Описание                                                                   |
| -------- | ------ | ----------- | -------------------------------------------------------------------------- |
| dateFrom | string | да          | YYYY-MM-DD, inclusive                                                      |
| dateTo   | string | да          | YYYY-MM-DD, inclusive, не раньше dateFrom                                  |
| konkName | string | нет         | trim + lowercase; без поля — все конкуренты кроме inactive; inactive — 400 |

**Ответ 202:** как `POST /api/apitasks` (`message`, `data.taskId`, `data.kind`, `data.status`, `data.pollIntervalMs`, …).

На `completed` в `result`: `fixedDays`, `fixedMonths`, `konkCount`, `scannedProducts`, `invalidUpdated`, `invalidKonkCount`, `dateFrom`, `dateTo`, optional `konkName`.

**Ошибки:** 400 валидация; 401; 403; 409 параллельная задача на тот же resource key; 429 лимит активных задач пользователя; 500.
