# Модуль Excel Jobs

## Назначение

Модуль убирает сборку XLSX с HTTP-потока Node. Раньше каждый Excel-эндпоинт держал запрос открытым и на main thread делал ExcelJS `writeBuffer`: при большом отчёте по продажам замирал весь процесс, включая параллельные запросы других пользователей. JSON для графиков ходил в те же агрегаты Mongo, но не строил книгу — поэтому графики не замерзали.

Excel-job — это отложенная выгрузка одного файла. Пользователь ставит задачу, сервер готовит файл в отдельном worker isolate, клиент смотрит прогресс подготовки, затем скачивает уже готовый файл обычным HTTP-download с `Content-Length`.

## Сущности и связи

**ExcelJob** — документ в Mongo: кто заказал (`userId`), какой отчёт (`kind`), сырые `params` как прислал клиент, статус жизненного цикла, фаза подготовки, прогресс 0–100, путь и имя готового файла, ошибка, `expiresAt`.

Связи: job принадлежит пользователю JWT; `kind` указывает на реестр отчётов, который валидирует params теми же Zod-схемами, что были у старых Excel-роутов, и вызывает прежние util/builder (sku-reporting, arts/poses/zones/grabo). Сами builders не знают про HTTP. Analog excel kinds удалены (2026-11-07).

**Очередь** — in-process, один активный worker. Второй Excel не стартует, пока первый не закончил. Это защита CPU, не брокер вроде Redis.

**Worker** — `worker_threads` с отдельным V8 isolate и своим подключением к Mongo. ExcelJS и плотные циклы по SKU/дням живут там. HTTP-процесс только пишет статус в Mongo и стримит готовый файл с диска.

**Файл** — временный `.xlsx` в каталоге temp (`{jobId}.xlsx`). Запись на диск происходит ещё в статусе `running` (фаза finalizing), затем job становится `ready`. Orphan-cleanup удаляет только файлы без соответствующего job в `ready`/`running`, чтобы не снести in-flight файл. После `ready` файл живёт ограниченное время (`expiresAt`), затем job становится `expired` и файл удаляется. Если при скачивании файл уже отсутствует на диске, job помечается `expired`.

## Статусы и фазы

Статусы: `queued` → `running` → `ready` | `failed` | `cancelled`; отдельно `expired`.

Фазы для UI подготовки: `queued`, `loading` (чтение Mongo), `building` (ячейки/ZIP), `finalizing` (запись на диск).

Прогресс — ориентир для UI, не гарантия линейности. Для больших SKU-отчётов builders шлют `onProgress` по блокам строк.

## Решения

- Без Redis/Bull: один процесс сервера, очередь в памяти, состояние в Mongo. Рестарт во время `running` помечает job failed и заново ставит `queued`.
- Скачивание не через `fetch().blob()`: файл уже на диске, отдача с `Content-Length` даёт нативный прогресс браузера. JWT в query не кладётся — короткий download-token с `typ=excel-dl`.
- Старые Excel GET/POST сохранены как 410 с `kind`, чтобы фронт мог мигрировать по месту клика.
- Charts и JSON sales-reports не входят в модуль и не меняют контракт.
- У SKU sales kinds (`sku-one-sales`, `sku-skugr-sales`, `sku-konk-sales`, `sku-selection-sales`) params могут включать `metrics` — выбор строк метрик в XLSX; схема та же, что у старых sales Excel-роутов (selection — без oldPath, сразу excel-jobs).
- У SKU stock kinds (`sku-one-stock`, `sku-skugr-stock`, `sku-konk-stock`, `sku-selection-stock`) — тот же param `metrics` со значениями `stock` / `price`.
- Selection kinds: либо `skuIds` (≥1, без upper bound), либо `selectAll: true` с фильтрами каталога `search`/`konkName`/`prodName` (XOR). Sales selection добавляет блок часток в XLSX.
- Multi-SKU kinds (`sku-konk-*`, `sku-skugr-*`, `sku-selection-*`, `sku-skugr-skus-share`) принимают опциональный `includeImages` (default `false`): при `true` слева колонка «Фото» с JPEG-превью до 100×100. Сбой/таймаут картинки — пустая ячейка, job не failed.
- `sku-skugr-skus-share` не имеет старого URL. Данные — агрегат JSON `skus-sales` за период: строка «Усього», доли штук и выручки; превью только при `includeImages: true`. `sortBy` / `sortOrder` меняют только порядок SKU-строк; строка «Усього» остаётся итогом.
- У `sku-skugr-sales` и `sku-skugr-stock` те же опциональные `sortBy` / `sortOrder` меняют порядок SKU-блоков. Без `sortBy` сохраняется порядок `skugr.skus`. Если `sortBy` задан без `sortOrder`, используется `desc`. Для stock `sortBy=stock` берёт остаток последнего дня периода после того же coalesce, что колонка «Залишок».
- `skugrs-export` не имеет старого URL. Выгружает все товарные группы без фильтров: название, полное имя конкурента, полное имя производителя, `url` группы, число SKU в группе. `pageUrl` в файл не входит. Пустой каталог даёт книгу только с шапкой.

## Ограничения

Не больше двух активных (`queued`+`running`) job на пользователя. Глобально одновременно собирается один Excel.
