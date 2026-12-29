# Модуль SKU Slices (Срезы SKU по датам)

## Назначение

Модуль собирает и хранит **сырые** остатки и цены SKU конкурентов и запускает cron их сбора. Source of truth по точкам stock/price — месячные документы `SkuSliceMonth`. Observability дневного прогона (rotation, counters, abort) — slim `SkuSliceDayMeta`. Legacy коллекция `sku_slices` (дневной Mixed `data`) больше не используется runtime; остаётся только для one-shot миграции/verify.

Отчётность (продажи, Excel, графики) вынесена в [sku-sales-reports](sku-sales-reports.md), [sku-excel-reports](sku-excel-reports.md), [sku-chart-reports](sku-chart-reports.md); общая логика — [sku-reporting](sku-reporting.md).

## Сущности

### SkuSliceMonth

Один документ на `(konkName, productId, month)`, где `month` — UTC midnight 1-го числа, `days` — карта `YYYY-MM-DD → { stock, price }` (включая sentinel `-1`). Уникальный индекс `(konkName, productId, month)`; дополнительный `(konkName, month)` для day-wide scan.

Все write-пути (scrape, compensation, air ingest, PATCH, ручной band-spike, pack-flip, fill внутренних дырок) и read-пути отчётов/API точек идут через store-слой months. После мутаций stock/price пересчитывается manufacturer rollup (`SkuManufacturerDaySales` в [sku-reporting](sku-reporting.md)) за день `D` и `D+1`. Ручной `PATCH /api/sku-slices/sku/:skuId` ставит ApiTask `sku-slices.patch-by-date` (202 + poll); rematerialize выполняется в runner. Остальные обычные write-пути ждут `afterSkuSliceStockMutation` синхронно. Air client PUT ставит `scheduleAfterSkuSliceStockMutation`: dirty-flag + singleflight + trailing coalesce в фоне, чтобы батч ingest не делал полный rematerialize на каждый SKU; у manufacturer sales краткое окно eventual consistency. Формула rollup: `stock === -1` → продажи дня = 0; рост остатка = поставка = 0; иначе `max(0, prev − curr)`; затем `Konk.recountDays`. Без forward-fill.

Backfill rollup: `npx tsx src/modules/sku-slices/scripts/runBackfillSkuSliceSales.ts --from YYYY-MM-DD --to YYYY-MM-DD [--konk name] [--apply]`.

Внутренние дырки в `days` (нет ключа дня либо `-1` в stock или price, включая частичный `-1`) закрываются копией целиком левой валидной точки, только если contiguous run ограничен filled-точками слева и справа. Хвосты и начало истории без правого или левого якоря не заполняются — так сохраняется сырой ряд для признания SKU невалидным. Полный проход истории: `runFillSkuSliceMonthHoles.ts` (dry-run по умолчанию, запись с `--apply`). Еженедельный крон `SkuInvalid` сначала закрывает дырки текущего и предыдущего календарного месяца, затем пересчитывает `isInvalid`. Внепланово тот же fill за выбранный период плюс sync флага — ApiTask `sku-slices.fill-holes.run`. После записи пересчитывается manufacturer rollup за затронутые дни `D` и `D+1`.

Balun и dojdevik заморожены (`inactiveCompetitors`): новые срезы, fill дырок, PATCH, pack-flip apply, band-spike apply, backfill rollup и прочие мутации истории для них не выполняются. Уже записанные `SkuSliceMonth` и rollup в Mongo не чистятся и не мигрируются. GET каталога, точек, day-status, продаж и discover/preview pack-flip / band-spike читают эту историю без записи.

### SkuSliceDayMeta

Slim документ `(konkName, date)` без точек: `rotationMeta`, `stats` (`filled` / `invalid` / `errorCount` / опционально `dueTotal`, `abortReason`). Пишется при scrape. Нужен для мониторинга «как прошёл день» без разворота всех month-доков.

### SkuSlice (legacy)

Дневной Mixed `data[productId]` — только источник для миграции в months. Runtime не пишет и не читает.

Полный перенос истории: `npx tsx src/modules/sku-slices/scripts/runMigrateAllSkuSlicesToMonths.ts [--apply] [--konk name] [--verify-sample 100] [--no-verify]`. Без `--apply` — dry-run с прогрессом `i/N` по каждому дневному срезу; с `--apply` — overwrite `days.*` и контрольная сверка 100 случайных срезов. Legacy `sku_slices` скрипт не удаляет.

Окноный materialize (устаревший helper): `runMaterializeSkuSliceMonths.ts --days-back …`.

## Связи

- **Sku** — `productId` совпадает с ключами в `SkuSliceMonth`.
- **Skugr** — sku-срез и client-pending обходят только SKU из групп с `isSliced: true`. Group-срез обходит все группы конкурента с непустым `url`, чтобы SKU из unsliced-групп не уходили во второй круг ложно.
- **browser** — серверный скрапинг. Sku-konk идут через `getSkuStockDataUtil` (страница товара). Group-konk (`balun2027`, `partymall`, `svbum`) обходят листинги групп. Partymall пишет сырые витринные пачки и цену пачки; svbum и balun2027 пишут штучный остаток и цену за штуку. При idle Air сеть не вызывается и пишутся `-1/-1` сразу по всем незаполненным sliced SKU, без пауз и abort на 15 invalid. Yumi/Balun/Dojdevik в scrape не участвуют. HTML-парсер Air используется в client-ingestion.

## Сбор данных

Cron ежедневно 20:00 Europe/Kiev по явному списку `scrapeCompetitors` (group `balun2027`/`partymall`/`svbum`, sku `perfect`/`yumin`/`sharte`, idle `air`). Skip `yumi`/`balun`/`dojdevik` в ночь не входят и уходят в TG как excluded. При idle Air ночной прогон пишет `-1/-1` без HTTP, без пауз и без abort на 15 подряд invalid; уже валидная точка не перезаписывается. Остальные konk идут параллельно. Вид среза задаёт `sliceKindByKonk`: дефолт sku (страница каждого sliced SKU), group-konk — листинг всех групп конкурента с пагинацией fill. После успешного листинга срез тем же набором правил fill создаёт недостающие SKU и линкует группу, без второго HTTP, и сразу пишет витринные точки всех карточек этой группы. Повтор того же SKU на другой группе перезаписывает день. Каталог ночи — все SKU конкурента, не только sliced. После обхода всех групп leftover — SKU каталога без ключа дня в `SkuSliceMonth`; они идут вторым кругом на страницу товара (`getSkuStockDataUtil`): значения геттера пишутся как есть, провал или полный `-1/-1` — точка `-1/-1`. Сразу `-1` без захода на карточку больше не пишется. Паузы листинга — `groupSlicePage`; второй круг — паузы sku-среза. Листинг группы ретраится трижды (паузы 1000/3000/5000 мс); пустой `url` сразу считается failed без HTTP. После прогона failed-группы уходят в Telegram: konk, количество, список id+url; длинный текст режется лимитом сообщения. Сбой TG не валит срез. Rotation в `sliceRotationByKonk` сейчас пустая: Air берёт полный sliced-каталог за день. Jitter sku-среза из `resolveSkuSliceRequestJitterMs` / `competitorScrapeProfiles`. Для Air — ярусы пауз и **чанки по 1000 HTTP fetch** с паузой 45–60 мин и `resetImpitClientCache`. Следующий чанк только по pending (valid точка в months skip без fetch). Abort: Cloudflare `ORIGIN_BLOCKED`, unsupported konk, либо **15 подряд** soft-invalid у HTTP-прогона Air (idle этот abort не использует). Group-срез при `ORIGIN_BLOCKED` после ретраев не обходит оставшиеся группы и не пишет leftover `-1`. TG-итог по konk включает `abortReason`. Ключ даты — `toNextKyivSliceDate`. Inactive konks в TG уходят как excluded, срез по ним не стартует.

Ручной scrape группы за сегодня для group-konk тоже идёт листингом этой группы: retry, fill по уже открытому листингу, точки карточек пишутся сразу, leftover SKU группы без точки дня — страница товара. Отдельный TG по failed listing у ручного запуска не шлётся. Weekly fill остаётся; срез лишь не ждёт следующего fill, если страница группы уже открыта.

Старые точки partymall в штуках пересчитываются one-shot скриптом `runRescalePartymallSlicePacks` (dry-run по умолчанию, запись с `--apply`, верхняя граница `--until`). В обход идут только SKU, у которых уже есть точка среза не позже вчерашнего дня по киевскому календарю: сегодняшние новички без старой истории не открываются и не пересчитываются. Pack снимается со страницы товара; `-1` не трогается. После записи пересчитывается manufacturer rollup. Скрипт запускают один раз до первого group-среза в пачках либо с `--until` последнего дня в штуках.

После срезов — post-pass: pack-flip auto-apply (`perfect`) старым однодневным inverse-детектором, manufacturer rollup без inactive konks. Авто-коррекций всплесков остатка нет. ApiTask `sku-slices.post-corrections.run` повторяет тот же набор; scoped `konkName` для inactive отклоняется на валидации.

Плато pack-flip (несколько дней на масштабе пачек, в том числе со скидкой поверх фасовки) ищет отдельный stock-led детектор: фактор — целый множитель остатка ≥ 2, цена должна прыгнуть в противоположную сторону, совпадение множителя цены с остатком не требуется. Каталожный `GET .../pack-flips` и per-SKU preview читают полную историю SKU, в том числе inactive, чтобы узкое окно дат не обрезало плато. Коррекция одного SKU — ручное подтверждение якорных дней и ApiTask `sku-slices.pack-flip.correct`: пересчёт `stock × k` / `price / k` сохраняет продажи и скидки внутри плато; якоря и `-1` не переписываются. Без валидного якоря сегмент остаётся `ambiguous` и не пишется. После записи rematerialize продаж идёт по всему span патчей плюс следующий день. Для inactive apply падает с `INACTIVE_COMPETITOR`.

Всплески остатка правятся вручную с клиента: discovery кандидатов (`POST .../band-spike/discover`) по `konkName` + `[stockMin, stockMax]` + даты (exit вне band, без `normalMax`), затем точечный RTL sandwich `small → band → small` на одном SKU (`POST .../sku/:skuId/correct-band-spike`, preview → apply). Правый якорь обязателен; отсутствующий left при валидном right не блокирует патч.

Параллельно — сохранённые диапазоны ([sku-stock-bands](sku-stock-bands.md)): `POST .../stock-bands/:bandId/discover` фильтрует sandwich через `normalMax` (left optional), batch ApiTask `sku-slices.stock-band.batch-correct` — тот же RTL. Гайд: [frontend: sku-stock-bands](../frontend/sku-stock-bands.md).

### Client-ingestion для Air

1. `GET /client/:konkName/pending` — очередь missing/`-1` среди sliced SKU konk по открытым точкам в months. Air-алиасы `/client/air/*` сохранены. Balun/Dojdevik дают 400.
2. `PUT /client/:konkName/sku/:skuId` — HTML → запись в months только если ключ отсутствует или `-1`; rollup manufacturer sales после `saved` — асинхронный coalesce. HTTP 404/410 карточки пишут `-1/-1`.

Сервер остаётся парсером Air HTML. Server compensation Air, Balun и Dojdevik не опрашивает.

Гайд: [frontend: client-scrape-compensation](../frontend/client-scrape-compensation.md).

## HTTP

- `GET /api/sku-slices` — **410** (legacy day-list); смотри day-status / day-invalid
- `GET /api/sku-slices/day-status` — meta/stats прогона + counts точек
- `GET /api/sku-slices/day-invalid` — пагинация invalid точек дня
- `GET /api/sku-slices/pack-flips` — список pack-flip аномалий за диапазон (без записи)
- `GET /api/sku-slices/sku/:skuId/pack-flips` — preview pack-flip одного SKU по полной истории
- `POST /api/sku-slices/sku/:skuId/correct-pack-flip` — коррекция pack-flip по якорям (ApiTask `sku-slices.pack-flip.correct`, 202)
- `GET /api/sku-slices/sku/:skuId` — точка на дату
- `PATCH /api/sku-slices/sku/:skuId` — ручная запись stock/price (ApiTask `sku-slices.patch-by-date`, 202)
- `POST /api/sku-slices/band-spike/discover` — список SKU с выходом из полосы остатка
- `POST /api/sku-slices/sku/:skuId/correct-band-spike` — клиентский RTL-corrector band-spike любого konk (preview/apply)
- `POST /api/sku-slices/stock-bands/:bandId/discover` — discover по сохранённому диапазону
- `POST /api/sku-slices/stock-bands/:bandId/batch-correct` — batch RTL-apply (ApiTask, 202)
- `POST /api/sku-slices/skugr/:skugrId/run-today` — ручной scrape группы за сегодня
- `POST /api/sku-slices/post-corrections/run` — post-pass за период (ApiTask, 202): pack-flip + rollup; optional `konkName`
- `POST /api/sku-slices/fill-holes/run` — fill внутренних дырок months за период + sync `isInvalid` (ApiTask, 202)
- `GET /api/sku-slices/sku/:skuId/range` — плотный ряд с forward-fill
- `GET /api/sku-slices/client/air/pending` — очередь client-ingest Air (алиас)
- `PUT /api/sku-slices/client/air/sku/:skuId` — запись точки Air из HTML (алиас)
- `GET /api/sku-slices/client/:konkName/pending` — очередь client-ingest `air`
- `PUT /api/sku-slices/client/:konkName/sku/:skuId` — запись точки Air из HTML

Подробности: [API sku-slices](../api/sku-slices.md).

## Роли

ADMIN.
