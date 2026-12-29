# Модуль Slices (Shared-утилиты срезов)

## Описание модуля

Модуль `slices` — **shared domain-модуль без HTTP и cron**. Он содержит общие конфигурации и утилиты, которые переиспользуют `sku-slices` и `slice-compensation`.

Тип модуля в архитектуре проекта: только `config/` + `utils/` + `__tests__/`.

## Содержимое

| Файл                                                                                                | Назначение                                                                                                   |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| [`config/excludedCompetitors.ts`](../../src/modules/slices/config/excludedCompetitors.ts)           | Compensation union + нормализация имён; skip scrape дублируется в `scrapeCompetitors`                        |
| [`config/scrapeCompetitors.ts`](../../src/modules/slices/config/scrapeCompetitors.ts)               | Явные списки ночного scrape: group / sku / idle / skip                                                       |
| [`config/inactiveCompetitors.ts`](../../src/modules/slices/config/inactiveCompetitors.ts)           | Полная заморозка: сейчас `balun`, `dojdevik`                                                                 |
| [`config/clientIngestKonks.ts`](../../src/modules/slices/config/clientIngestKonks.ts)               | Konks client-ingest срезов и fill: только `air`                                                              |
| [`config/sliceRotationByKonk.ts`](../../src/modules/slices/config/sliceRotationByKonk.ts)           | Per-konk цикл среза (rotation): сколько дней и какой bucket сегодня                                          |
| [`config/competitorScrapeProfiles.ts`](../../src/modules/slices/config/competitorScrapeProfiles.ts) | Throttle-профили скрапинга по konk и типу run                                                                |
| [`config/sliceKindByKonk.ts`](../../src/modules/slices/config/sliceKindByKonk.ts)                   | Вид среза: sku (страница товара) или group (листинг групп). Сейчас group — `balun2027`, `partymall`, `svbum` |
| [`config/promUaCompanySiteKonks.ts`](../../src/modules/slices/config/promUaCompanySiteKonks.ts)     | Идентификатор платформы Prom company site (`balun`, `dojdevik`); write-пути их не гоняют                     |
| [`utils/delayAfterSkuFetch.ts`](../../src/modules/slices/utils/delayAfterSkuFetch.ts)               | Пауза после SKU: skuSlice jitter из scrape-профилей                                                          |
| [`utils/inactiveCompetitorError.ts`](../../src/modules/slices/utils/inactiveCompetitorError.ts)     | `InactiveCompetitorError` / `INACTIVE_COMPETITOR` для write-путей                                            |
| [`config/packFlipAutoApplyKonks.ts`](../../src/modules/slices/config/packFlipAutoApplyKonks.ts)     | Конкуренты, для которых sku-slices cron делает pack-flip review с записью                                    |
| [`utils/sliceRotation.ts`](../../src/modules/slices/utils/sliceRotation.ts)                         | Bucket по `productId`, dayIndex по дате среза                                                                |
| [`utils/competitorScrapeThrottle.ts`](../../src/modules/slices/utils/competitorScrapeThrottle.ts)   | Resolve профилей и задержки между unit/page/group                                                            |
| [`utils/enumerateSliceDates.ts`](../../src/modules/slices/utils/enumerateSliceDates.ts)             | Перечисление UTC-дней в диапазоне `from…to`                                                                  |
| [`utils/isInvalidSliceStockResult.ts`](../../src/modules/slices/utils/isInvalidSliceStockResult.ts) | Правила сентинельных значений `-1`                                                                           |
| [`utils/mapSliceDocsToRangeItems.ts`](../../src/modules/slices/utils/mapSliceDocsToRangeItems.ts)   | Документы срезов → `{ date, stock, price }[]` (sparse или dense с forward-fill)                              |
| [`utils/salesComparisonUtils.ts`](../../src/modules/slices/utils/salesComparisonUtils.ts)           | Продажи/выручка из рядов остатков, дни поставки                                                              |
| [`utils/detectPackFlipSpike.ts`](../../src/modules/slices/utils/detectPackFlipSpike.ts)             | Детектор кратной инверсии `stock`/`price` (pack-flip) без привязки к конкуренту                              |
| [`utils/detectPackFlipPlateau.ts`](../../src/modules/slices/utils/detectPackFlipPlateau.ts)         | Детектор плато pack-flip: stock-led фактор, скидка поверх фасовки, preview по якорям                         |

## Концепции и принятые решения

### Исключения конкурентов

Ночной cron и rollup идут по явному `scrapeCompetitors`, без `Sku.distinct`:

- group-срез: `balun2027`, `partymall`, `svbum`
- sku-срез: `perfect`, `yumin`, `sharte`
- idle без HTTP: `air`
- skip: `yumi`, `dojdevik`, `balun`

`excludedCompetitors.skuSlices` совпадает со skip-списком и остаётся для compensation union. Yumi — слабое исключение: live/fill/invalid у него не меняются. Balun и dojdevik дополнительно в `inactiveCompetitors`: сервер не пишет срезы, не ставит `-1`, не крутит compensation/invalid/ingest/fill и не мутирует уже лежащую историю. Чтение каталога и GET срезов/отчётов по Mongo остаётся.

Отдельно `compensationExcludedCompetitors` + `getCompensationExcludedCompetitorSet` — union со skip-списком **только для компенсации**. Compensation-only сейчас `air` (серверный idle, хвост через client-ingest). Server compensation дополнительно оставляет в очереди только group+sku scrape-set. Balun и dojdevik попадают в union через skip-список.

Имена нормализуются через `normalizeCompetitorName` (trim + lowercase). Write-пути inactive проверяют `isInactiveCompetitor`.

### Вид среза sku / group

`sliceKindByKonk` разделяет конкурентов: sku-срез открывает страницу каждого sliced SKU, group-срез обходит листинги товарных групп и берёт цену/остаток с карточек. Новый group-konk — строка в карте плюс listing-парсер stock/price, без ветвления в cron. Для group-среза отдельный throttle `groupSlicePage`: пауза между страницами группы и между группами длиннее fill. Точки листинга пишутся сразу после группы; второй круг group-среза — SKU без ключа дня после обхода — идёт страницами товара с паузами sku-среза.

### Контракт `-1`

`-1` в полях `stock` или `price` означает «данные недоступны». Полный провал скрапинга — оба поля `-1`. Утилита `isInvalidSliceStockResult` используется при сборке и компенсации срезов; для SKU дополнительно проверяется невалидная цена (`isInvalidSkuSliceDataItem` в `slice-compensation`).

### Продажи из остатков

`salesComparisonUtils` реализует расчёт продаж как разницу остатков между днями, учёт дней поставки (`isDeliveryDay`) и выручку — общая логика для Excel и JSON-отчётов в `sku-slices` / reporting.

### Диапазоны дат

`enumerateSliceDates` перечисляет UTC-дни в диапазоне. `mapSliceDocsToRangeItems` строит временной ряд для range-эндпоинтов:

- без `range` — sparse: только даты с ключом в `data`;
- с `{ dateFrom, dateTo }` — dense: каждый день диапазона; forward-fill пропусков и `-1` (warm-start — день до `dateFrom`); до первого валидного значения — `0`.

Семантика валидной метрики: `isValidSliceMetricValue` (конечное число, не `-1`). Reporting coalesce использует ту же проверку; range API отдаёт `0` вместо `null` на leading gap.

### Rotation server-срезов (SKU)

Per-konk цикл в `sliceRotationByKonk` (сейчас пусто: Air без rotation, полный каталог за день). Bucket товара: `stableStringBucket(productId) % cycleDays`. Day index: календарный день Kyiv `% cycleDays`. Если у konk задан цикл — cron пишет в `SkuSliceMonth` только due-bucket, `rotationMeta` на `SkuSliceDayMeta` — observability, client-ingest фильтрует pending по тому же правилу.

### Throttle скрапинга конкурентов

`competitorScrapeProfiles` + `competitorScrapeThrottle` — единый источник jitter/pause для SKU-срезов, weekly skugr fill и group-pages pagination. Per-konk override в config map; runner'ы вызывают resolver, не hardcode `if (air)`.

`delayAfterSkuFetch` ставит паузу skuSlice jitter из профиля konk. Inactive Prom konks в срезы не входят, scrape-pace для них не вызывается.

### Pack-flip

Детектор `detectPackFlipSpike` ищет классическую кратную инверсию остатка и цены: произведение почти константа, скачки в противоположные стороны, целочисленный фактор ≥ 2. Множители остатка и цены могут разъехаться на округлении копеек — канонический фактор берётся с остатка, с цены только если у остатка нет целого. Это сбой единицы (фасовка vs штука), не продажа. Скачок только цены при остатке в пределах ±10% помечается отдельно без патча. Неоднозначные серии без возврата к одному масштабу не трогают. Этот детектор остаётся у ночного auto-apply.

`detectPackFlipPlateau` ищет плато на несколько дней: фактор ведётся по остатку с более широким допуском (продажи на краю сдвигают ratio), цена нужна только как встречный скачок. Скидка поверх фасовки не ломает детект. Рескейл дня — `stock × k` и `price / k`, поэтому скидочная цена за штуку сохраняется. Плато без возврата к соседнему масштабу помечается `ambiguous`, пока оператор не подтвердит якорь. Preview по якорям не копирует якорные stock/price на весь сегмент.

Конфиг `packFlipAutoApplyKonks` — кто получает авто-рескейл после ночных sku-срезов. Сейчас там `perfect`. Новый конкурент — строка в массиве, не копия runner'а. I/O точек `SkuSliceMonth` живёт в sku-slices (`reviewPackFlipsUtil` для cron, plateau-review для HTTP); HTTP-проверка не пишет в Mongo.

## Связи между модулями

**Потребители:**

- `sku-slices` — cron, сырые read API, pack-flip review, `sliceDataAggregationStages`;
- `sku-reporting` — shared utils/schemas для reporting-модулей;
- `sku-excel-reports`, `sku-sales-reports`, `sku-chart-reports` — HTTP-отчёты;
- `slice-compensation` — exclusions и семантика `-1`;
- `skus` — `runSkuInvalidFlagSync` использует правила invalid.

**Запрещено** импортировать `controllers/common/` другого slice-модуля — общий код выносится сюда (см. [project.mdc](../../.cursor/rules/project.mdc)).

Домен **analogs / analog-slices** удалён (2026-11-07) и больше не является потребителем.
