# Модуль SKU Slices (Срезы SKU по датам)

## Назначение

Модуль собирает и хранит **сырые** остатки и цены SKU конкурентов и запускает cron их сбора. Source of truth по точкам stock/price — месячные документы `SkuSliceMonth`. Observability дневного прогона (rotation, counters, abort) — slim `SkuSliceDayMeta`. Legacy коллекция `sku_slices` (дневной Mixed `data`) больше не используется runtime; остаётся только для one-shot миграции/verify.

Отчётность (продажи, Excel, графики) вынесена в [sku-sales-reports](sku-sales-reports.md), [sku-excel-reports](sku-excel-reports.md), [sku-chart-reports](sku-chart-reports.md); общая логика — [sku-reporting](sku-reporting.md).

## Сущности

### SkuSliceMonth

Один документ на `(konkName, productId, month)`, где `month` — UTC midnight 1-го числа, `days` — карта `YYYY-MM-DD → { stock, price }` (включая sentinel `-1`). Уникальный индекс `(konkName, productId, month)`; дополнительный `(konkName, month)` для day-wide scan.

Все write-пути (scrape, compensation, air ingest, PATCH, ручной band-spike, pack-flip) и read-пути отчётов/API точек идут через store-слой months. После мутаций stock/price пересчитывается manufacturer rollup (`SkuManufacturerDaySales` в [sku-reporting](sku-reporting.md)) за день `D` и `D+1`. Ручной `PATCH /api/sku-slices/sku/:skuId` ставит ApiTask `sku-slices.patch-by-date` (202 + poll); rematerialize выполняется в runner. Остальные обычные write-пути ждут `afterSkuSliceStockMutation` синхронно. Air client PUT ставит `scheduleAfterSkuSliceStockMutation`: dirty-flag + singleflight + trailing coalesce в фоне, чтобы батч ingest не делал полный rematerialize на каждый SKU; у manufacturer sales краткое окно eventual consistency. Формула rollup: `stock === -1` → продажи дня = 0; рост остатка = поставка = 0; иначе `max(0, prev − curr)`; затем `Konk.recountDays`. Без forward-fill.

Backfill rollup: `npx tsx src/modules/sku-slices/scripts/runBackfillSkuSliceSales.ts --from YYYY-MM-DD --to YYYY-MM-DD [--konk name] [--apply]`.

One-shot rescale фасовки dojdevik: `runRescaleDojdevikPackSlices.ts` сравнивает legacy packSize (старый regex по любой «кількість») с актуальным `extractDojdevikPackCount` по live HTML карточки и переписывает историю `SkuSliceMonth` формулой `stock' = stock × new/old`, `price' = price × old/new` (sentinel `-1` не трогает). Это не pack-flip: детект кратной инверсии между днями здесь не используется и для кейса коробка/набір опасен. После apply нужен backfill продаж за затронутый диапазон; правильный парсер на прод имеет смысл деплоить уже после выравнивания истории.

### SkuSliceDayMeta

Slim документ `(konkName, date)` без точек: `rotationMeta`, `stats` (`filled` / `invalid` / `errorCount` / опционально `dueTotal`, `abortReason`). Пишется при scrape. Нужен для мониторинга «как прошёл день» без разворота всех month-доков.

### SkuSlice (legacy)

Дневной Mixed `data[productId]` — только источник для миграции в months. Runtime не пишет и не читает.

Полный перенос истории: `npx tsx src/modules/sku-slices/scripts/runMigrateAllSkuSlicesToMonths.ts [--apply] [--konk name] [--verify-sample 100] [--no-verify]`. Без `--apply` — dry-run с прогрессом `i/N` по каждому дневному срезу; с `--apply` — overwrite `days.*` и контрольная сверка 100 случайных срезов. Legacy `sku_slices` скрипт не удаляет.

Окноный materialize (устаревший helper): `runMaterializeSkuSliceMonths.ts --days-back …`.

## Связи

- **Sku** — `productId` совпадает с ключами в `SkuSliceMonth`.
- **Skugr** — cron и client-pending обходят только SKU из групп с `isSliced: true`.
- **browser** — серверный скрапинг через `getSkuStockDataUtil` (Air и Prom company site Balun/Dojdevik через impit); HTML-парсер Air также используется в client-ingestion.

## Сбор данных

Cron ежедневно 20:00 Europe/Kiev; конкуренты из `slices/config/excludedCompetitors` (сейчас из sku-cron исключён `yumi`; Air в primary cron остаётся). Balun и dojdevik в этом cron идут **последовательно** (общий Prom IP); остальные konk по-прежнему параллельно. Rotation в `sliceRotationByKonk` сейчас пустая: Air берёт полный sliced-каталог за день. Jitter из `resolveSkuSliceRequestJitterMs` / `competitorScrapeProfiles`; для Prom — adaptive цикл ~700 SKU/час (джиттер 4.5–6 с). Для Air — ярусы пауз и **чанки по 1000 HTTP fetch** с паузой 45–60 мин и `resetImpitClientCache`. Следующий чанк только по pending (valid точка в months skip без fetch). Abort: Cloudflare `ORIGIN_BLOCKED`, Prom HTTP 429 (`rate_limited`), unsupported konk, либо **15 подряд** soft-invalid. 429 не ретраится. TG-итог по konk включает `abortReason`. Ключ даты — `toNextKyivSliceDate`.

После срезов всех конкурентов — post-pass: pack-flip auto-apply (`perfect`), manufacturer rollup. Авто-коррекций всплесков остатка нет. ApiTask `sku-slices.post-corrections.run` повторяет тот же набор (со скоупом по `konkName`, если задан).

Всплески остатка правятся вручную с клиента: discovery кандидатов (`POST .../band-spike/discover`) по `konkName` + `[stockMin, stockMax]` + даты (exit вне band, без `normalMax`), затем точечный RTL sandwich `small → band → small` на одном SKU (`POST .../sku/:skuId/correct-band-spike`, preview → apply). Правый якорь обязателен; отсутствующий left при валидном right не блокирует патч.

Параллельно — сохранённые диапазоны ([sku-stock-bands](sku-stock-bands.md)): `POST .../stock-bands/:bandId/discover` фильтрует sandwich через `normalMax` (left optional), batch ApiTask `sku-slices.stock-band.batch-correct` — тот же RTL. Гайд: [frontend: sku-stock-bands](../frontend/sku-stock-bands.md).

### Client-ingestion для Air

1. `GET /client/air/pending` — очередь missing/`-1` среди sliced Air SKU по сегодняшним точкам в months;
2. `PUT /client/air/sku/:skuId` — HTML → запись в months только если ключ отсутствует или `-1`; rollup manufacturer sales после `saved` — асинхронный coalesce (ответ PUT не ждёт full-day rematerialize).

Гайд: [frontend: air-client-sku-slices](../frontend/air-client-sku-slices.md).

## HTTP

- `GET /api/sku-slices` — **410** (legacy day-list); смотри day-status / day-invalid
- `GET /api/sku-slices/day-status` — meta/stats прогона + counts точек
- `GET /api/sku-slices/day-invalid` — пагинация invalid точек дня
- `GET /api/sku-slices/pack-flips` — проверка pack-flip за диапазон (без записи)
- `GET /api/sku-slices/sku/:skuId` — точка на дату
- `PATCH /api/sku-slices/sku/:skuId` — ручная запись stock/price (ApiTask `sku-slices.patch-by-date`, 202)
- `POST /api/sku-slices/band-spike/discover` — список SKU с выходом из полосы остатка
- `POST /api/sku-slices/sku/:skuId/correct-band-spike` — клиентский RTL-corrector band-spike любого konk (preview/apply)
- `POST /api/sku-slices/stock-bands/:bandId/discover` — discover по сохранённому диапазону
- `POST /api/sku-slices/stock-bands/:bandId/batch-correct` — batch RTL-apply (ApiTask, 202)
- `POST /api/sku-slices/skugr/:skugrId/run-today` — ручной scrape группы за сегодня
- `POST /api/sku-slices/post-corrections/run` — post-pass за период (ApiTask, 202): pack-flip + rollup; optional `konkName`
- `GET /api/sku-slices/sku/:skuId/range` — плотный ряд с forward-fill
- `GET /api/sku-slices/client/air/pending` — очередь client-ingest
- `PUT /api/sku-slices/client/air/sku/:skuId` — запись точки из HTML

Подробности: [API sku-slices](../api/sku-slices.md).

## Роли

ADMIN.
