# Модуль Slices (Shared-утилиты срезов)

## Описание модуля

Модуль `slices` — **shared domain-модуль без HTTP и cron**. Он содержит общие конфигурации и утилиты, которые переиспользуют `sku-slices` и `slice-compensation`.

Тип модуля в архитектуре проекта: только `config/` + `utils/` + `__tests__/`.

## Содержимое

| Файл                                                                                                | Назначение                                                                               |
| --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| [`config/excludedCompetitors.ts`](../../src/modules/slices/config/excludedCompetitors.ts)           | Списки конкурентов: primary cron + compensation-only (`compensationExcludedCompetitors`) |
| [`config/clientIngestKonks.ts`](../../src/modules/slices/config/clientIngestKonks.ts)               | Konks client-ingest срезов и fill: `air`, `balun`, `dojdevik`                            |
| [`config/sliceRotationByKonk.ts`](../../src/modules/slices/config/sliceRotationByKonk.ts)           | Per-konk цикл среза (rotation): сколько дней и какой bucket сегодня                      |
| [`config/competitorScrapeProfiles.ts`](../../src/modules/slices/config/competitorScrapeProfiles.ts) | Throttle-профили скрапинга по konk и типу run                                            |
| [`config/promUaCompanySiteKonks.ts`](../../src/modules/slices/config/promUaCompanySiteKonks.ts)     | Prom company site konks (`balun`, `dojdevik`) на общем Railway IP                        |
| [`config/promUaScrapeThrottle.ts`](../../src/modules/slices/config/promUaScrapeThrottle.ts)         | Лимиты Prom: 700 SKU/час, коридор 600–800, gap HTTP 300 мс                               |
| [`utils/delayAfterSkuFetch.ts`](../../src/modules/slices/utils/delayAfterSkuFetch.ts)               | Пауза после SKU: Prom — adaptive cycle, остальные — skuSlice jitter                      |
| [`config/packFlipAutoApplyKonks.ts`](../../src/modules/slices/config/packFlipAutoApplyKonks.ts)     | Конкуренты, для которых sku-slices cron делает pack-flip review с записью                |
| [`utils/sliceRotation.ts`](../../src/modules/slices/utils/sliceRotation.ts)                         | Bucket по `productId`, dayIndex по дате среза                                            |
| [`utils/competitorScrapeThrottle.ts`](../../src/modules/slices/utils/competitorScrapeThrottle.ts)   | Resolve профилей и задержки между unit/page/group                                        |
| [`utils/enumerateSliceDates.ts`](../../src/modules/slices/utils/enumerateSliceDates.ts)             | Перечисление UTC-дней в диапазоне `from…to`                                              |
| [`utils/isInvalidSliceStockResult.ts`](../../src/modules/slices/utils/isInvalidSliceStockResult.ts) | Правила сентинельных значений `-1`                                                       |
| [`utils/mapSliceDocsToRangeItems.ts`](../../src/modules/slices/utils/mapSliceDocsToRangeItems.ts)   | Документы срезов → `{ date, stock, price }[]` (sparse или dense с forward-fill)          |
| [`utils/salesComparisonUtils.ts`](../../src/modules/slices/utils/salesComparisonUtils.ts)           | Продажи/выручка из рядов остатков, дни поставки                                          |
| [`utils/detectPackFlipSpike.ts`](../../src/modules/slices/utils/detectPackFlipSpike.ts)             | Детектор кратной инверсии `stock`/`price` (pack-flip) без привязки к конкуренту          |
| [`utils/detectPackFlipPlateau.ts`](../../src/modules/slices/utils/detectPackFlipPlateau.ts)         | Детектор плато pack-flip: stock-led фактор, скидка поверх фасовки, preview по якорям     |

## Концепции и принятые решения

### Исключения конкурентов

Конфиг `excludedCompetitors` задаёт списки для **primary cron** срезов:

- `skuSlices` — `yumi`.

Air, Balun и Dojdevik в primary cron не исключаются: при idle ночной прогон пишет `-1/-1` без сети, хвост дозаполняет client-ingestion. Yumi-skip здесь не используется — иначе точки дня не появятся.

Отдельно `compensationExcludedCompetitors` + `getCompensationExcludedCompetitorSet` — union с cron-списком **только для компенсации**. Сейчас туда входят `air`, `balun`, `dojdevik`: серверный idle, повторный опрос с Railway писал бы `-1`; хвост дозаполняется через client-ingestion.

Имена нормализуются через `normalizeCompetitorName` (trim + lowercase). Primary cron смотрит только `excludedCompetitors`; compensation — union.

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

Prom company site (`balun`, `dojdevik`) сидит на одном Railway IP. HTTP к Prom идёт через process-wide serial gate. Между SKU runner вызывает `delayAfterSkuFetch`: каждый цикл берётся из джиттера 4.5–6 с (коридор 600–800 SKU/час, ориентир среднего 700). При `PROMUA_IDLE_MODE` паузы нет: pending точки быстро получают `-1/-1`, filled не затираются. Ночной sku-slices cron гоняет эти два konk последовательно. Первый HTTP 429 обрывает run, хвост не пишется `-1`.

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
