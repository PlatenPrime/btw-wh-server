# API JSON-отчётов продаж SKU

Базовый путь: `/api/sku-sales-reports`. Продажи, выручка и агрегаты по Skugr. Нормализация `-1` и `Konk.recountDays` — как в прежнем `sku-slices` (см. [миграцию](sku-api-migration.md)).

Доступ: checkAuth + checkRoles(ADMIN).

## Эндпоинты

### GET `/api/sku-sales-reports/sku/:skuId/by-date`

Продажи и выручка по SKU на одну дату.

**Path:** `skuId` — ObjectId.

**Query:** `date` (YYYY-MM-DD).

**Ответ 200:** `{ message: string, data: { sales, revenue, price, isDeliveryDay } }`.

---

### GET `/api/sku-sales-reports/sku/:skuId/range`

Продажи и выручка по SKU за период.

**Path:** `skuId` — ObjectId.

**Query:** `dateFrom`, `dateTo` (YYYY-MM-DD), `dateFrom` ≤ `dateTo`.

**Ответ 200:** `{ message: string, data: Array<{ date, sales, revenue, price, isDeliveryDay }> }`.

---

### GET `/api/sku-sales-reports/skugr/:skugrId/daily-summary`

Дневные суммы остатков, продаж и выручки по товарной группе.

**Path:** `skugrId` — ObjectId.

**Query:** `dateFrom`, `dateTo`.

**Ответ 200:** `{ message: string, data: Array<{ date, stock, sales, revenue }>, totals: { sales, revenue, stockChange } }`.

`data` — дневные суммы. `totals.sales` и `totals.revenue` — суммы по дням периода. `totals.stockChange` = остаток последнего дня минус остаток первого дня.

---

### GET `/api/sku-sales-reports/skugr/:skugrId/skus-sales`

Итоги продаж за период по каждому SKU внутри товарной группы.

**Path:** `skugrId` — ObjectId.

**Query:** `dateFrom`, `dateTo` (YYYY-MM-DD), `dateFrom` ≤ `dateTo`.

**Ответ 200:** `{ message: string, skugrTitle: string, data: Array<{ skuId, title, productId, artikul, imageUrl, salesPcs, salesUah }>, all: { title, salesPcs, salesUah } }`.

---

### GET `/api/sku-sales-reports/konk-prod/skugr-groups-sales`

Итоги продаж за период по каждой Skugr пары `konk` + `prod`.

**Query:** `konk`, `prod`, `dateFrom`, `dateTo`.

**Ответ 200:** `{ message: string, data: Array<{ skugrId, title, salesPcs, salesUah }>, all: { title, salesPcs, salesUah } }`.

`all` — итог по строкам `data` (сумма товарных групп отчёта), не отдельная агрегация по всем SKU производителя.
