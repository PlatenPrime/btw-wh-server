# Модуль Skugrs (группы товаров конкурента)

## Описание модуля

Модуль `skugrs` хранит **группы товаров конкурента**: логические наборы карточек SKU (`Sku`) для заданного конкурента (`konkName`) и производителя (`prodName`). У одной пары конкурент + производитель может быть несколько групп (например, разные размеры или подборки).

## Сущности модуля

### Skugr (группа товаров конкурента)

- `konkName`: string — имя-ключ конкурента
- `prodName`: string — имя-ключ производителя
- `title`: string — название группы
- `url`: string — ссылка группы: URL листинга, по которому fill и client scrape собирают состав
- `pageUrl`: string — ссылка на страницу группы. Хранится отдельно от `url`. Fill, cron refill и client pending по-прежнему читают только `url`; `pageUrl` нужен фронтенду для отображения и правки. Для старых документов без поля API отдаёт пустую строку
- `isSliced`: boolean — участвует ли группа в срезах
- `skus`: массив MongoDB ObjectId — ссылки на документы коллекции `skus`
- `_id`, `createdAt`, `updatedAt`: системные поля

## Связи между сущностями

**Skugr → Sku**: группа содержит массив идентификаторов товаров конкурента. Это основная структурная связка модуля. Обратной ссылки от `Sku` к группе в схеме `Sku` нет: один и тот же `Sku` может фигурировать в `skus` у нескольких групп. Удаление только документа `Skugr` не трогает документы `Sku` и не чистит массивы у других групп; отдельные операции API описывают, когда удаляются или только отвязываются SKU и как синхронизируются пересечения по группам.

## Концепции и принятые решения

### Состав группы при создании

Массив `skus` задаётся в теле `POST /api/skugrs`. Дубликаты id в запросе приводятся к уникальному набору перед сохранением. Все переданные id должны существовать в коллекции `skus`, иначе возвращается ошибка 400.

### Изменение состава `skus` после создания

Ручное добавление id в `skus` по-прежнему только при `POST /api/skugrs`. Дополнительно есть **POST `/api/skugrs/id/:id/fill-skus`** (роль ADMIN): по `konkName` вызывается парсер страниц группы в модуле `browser` (поддерживаются `yumi`, `yumin`, `air`, `sharte`, `perfect`, `svbum`, `partymall`, `balun2027`; поле `url` группы — URL первой страницы категории или листинга, для svbum/partymall вместе с query-фильтром `ocf`). Пока включён `AIR_IDLE_MODE`, серверный fill для **air** не выполняется: cron пропускает эти группы, ручной `fill-skus` отвечает `CLIENT_INGEST_REQUIRED`. Balun и dojdevik — inactive: серверный fill и client `fill-page` закрыты, состав групп не пересобирается. Состав air-групп обновляется клиентским каналом: расширение шлёт разобранные карточки, сервер тем же apply пишет состав. Создаются недостающие `Sku` (уникальность по `url` глобально). Существующие по `url` добавляются в массив `skus` группы; поля карточки при этом обычно не трогаются, **за исключением** SKU с временным производителем `newsku`: при заполнении группы с реальным `prodName` таким SKU сразу проставляется производитель этой группы. Если заполняется группа с `prodName: newsku`, существующий по URL SKU с уже назначенным **другим** производителем в состав этой группы **не** включается. У новых SKU поля `title`, `url` и `imageUrl` берутся из выдачи парсера. Если карточка листинга пришла с другим URL, но канонический `productId` и непустой `artikul` совпадают с уже существующим Sku, fill переписывает только `url` этого документа и второй Sku не создаёт. Пустой `artikul` с любой стороны совпадением не считается: строка остаётся конфликтом `productId`. Если новый URL уже принадлежит другому Sku, ссылку не переносят и чужой документ в группу не добавляют. Смена URL выполняется даже когда Sku в текущую группу не попадает, в том числе когда группа с `prodName: newsku` не забирает карточку с другим производителем. Число таких перезаписей — счётчик `updatedUrl`. Подробности, счётчики `stats` и тело запроса — в [API Skugrs](../api/skugrs.md). Гайды UI: [frontend: svbum](../frontend/svbum.md), [frontend: dojdevik](../frontend/dojdevik.md).

**Очистка состава без удаления карточек SKU:** **POST `/api/skugrs/id/:id/clear-skus`** обнуляет массив `skus` у одной группы, чтобы затем заново наполнить его (например, через `fill-skus`).

**Зачистка промоутнутых из «Новинок»:** **POST `/api/skugrs/purge-promoted-from-newsku`** (роль ADMIN) одним вызовом обходит все группы с `prodName: newsku` и убирает из их массивов `skus` ссылки на карточки, у которых уже другой `prodName`. Документы `Sku` не удаляются и не меняются; в группах остаются только ещё не присвоенные (`prodName: newsku`). Счётчики ответа — в [API Skugrs](../api/skugrs.md).

**Удаление группы вместе с карточками SKU:** **DELETE `/api/skugrs/id/:id/with-skus`** удаляет документ группы и документы `Sku` по всем id из её массива `skus`; для id, которые ещё встречались в других группах, эти ссылки предварительно убираются из массивов `skus` остальных групп, чтобы не оставалось указателей на уже удалённые документы.

### Редактирование метаданных

Через `PATCH` можно менять `konkName`, `prodName`, `title`, `url`, `pageUrl`.
Через `PATCH` также можно менять `isSliced`.
`pageUrl` на создании необязателен: без поля сохраняется пустая строка. Непустой `pageUrl` должен быть валидным URL; пустая строка очищает поле.

### Участие в срезах и backfill

Поле `isSliced` определяет, должна ли товарная группа участвовать в sku-срезах и client-pending. Group-срез `balun2027`, `partymall` и `svbum` обходит все группы конкурента, в том числе unsliced, и после открытого листинга применяет те же правила fill, что `fill-skus`: создаёт недостающие SKU, линкует и переписывает URL по совпадению `productId`+`artikul`. Weekly fill при этом не отключается. Для старых документов без `isSliced` предусмотрен единоразовый endpoint `POST /api/skugrs/set-is-sliced`, который проставляет `isSliced: true` только там, где поле отсутствует.

### Индексы

Составной индекс `{ konkName: 1, prodName: 1 }` ускоряет выборки по конкуренту и производителю.

### Weekly cron refill (вс 22:00 Kyiv)

`startFillSkugrSkusCron` последовательно обходит все группы, кроме тех, для кого серверный fill выключен (`isServerSkugrFillDisabled`: air при `AIR_IDLE_MODE`, inactive balun/dojdevik всегда — скип, не ошибка). Throttle из `slices/config/competitorScrapeProfiles` (`runKind: groupPagesFill` / `groupPagesPage`): между страницами листинга — jitter (дефолт 800–1600 ms; **air** 2000–4000 ms, актуален когда idle выключен); между группами **air** — inter-unit 45–90 s и cluster каждые 5 групп 20–40 s. При `ORIGIN_BLOCKED` на air-группе (idle выключен) cron **не обрабатывает оставшиеся air-группы** в этом run; группы других конкурентов продолжают.

Refill air при idle — unpacked-расширение [`chrome-extensions/btw-client-scrape`](../../chrome-extensions/btw-client-scrape): очередь `GET /api/skugrs/client/:konkName/pending`, по страницам `POST /api/skugrs/client/:konkName/id/:id/fill-page`. Канал только для `air`. Контракт: [клиентский scrape](../frontend/client-scrape-compensation.md).

### Роли доступа

Как у модуля `skus`:

- чтение (`GET`) — роль USER;
- создание и обновление (`POST`, `PATCH`) — роль ADMIN;
- удаление (`DELETE`) — роль PRIME.

## API эндпоинты

- `GET /api/skugrs` — список групп с фильтрами и пагинацией
- `GET /api/skugrs` поддерживает фильтр `isSliced=true|false`
- `GET /api/skugrs/id/:id` — одна группа: метаданные без поля `skus` в ответе
- `POST /api/skugrs` — создание группы
- `POST /api/skugrs/set-is-sliced` — единоразовый backfill `isSliced=true` для старых документов
- `POST /api/skugrs/id/:id/fill-skus` — заполнение группы SKU из парсера browser по `konkName` (для air при idle — `CLIENT_INGEST_REQUIRED`; inactive balun/dojdevik — `INACTIVE_COMPETITOR`; остальные — серверный crawl листинга)
- `GET /api/skugrs/client/air/pending` — очередь Air-групп для клиентского refill (алиас)
- `POST /api/skugrs/client/air/id/:id/fill-page` — карточки одной страницы Air-листинга → additive fill (алиас)
- `GET /api/skugrs/client/:konkName/pending` — очередь групп client-ingest `air`
- `POST /api/skugrs/client/:konkName/id/:id/fill-page` — страница листинга Air
- `POST /api/skugrs/id/:id/clear-skus` — обнулить массив `skus` у группы
- `PATCH /api/skugrs/id/:id` — обновление полей группы
- `DELETE /api/skugrs/id/:id` — удаление только документа группы
- `DELETE /api/skugrs/id/:id/with-skus` — удаление группы и связанных документов `Sku` с очисткой пересечений в других группах

Подробности: [API Skugrs](../api/skugrs.md).

Выгрузка всех товарных групп (название, полные имена конкурента и производителя, `url`, число SKU) — excel-job kind `skugrs-export`, см. [API Excel Jobs](../api/excel-jobs.md).

Отчёты по составу группы (`skus`) за период — в модулях [SKU Sales Reports](sku-sales-reports.md) и [SKU Excel Reports](sku-excel-reports.md): JSON `daily-summary`, Excel остатков/продаж по `skugrId` описаны в [API sku-sales-reports](../api/sku-sales-reports.md) и [API sku-excel-reports](../api/sku-excel-reports.md).

## Формат данных в ответах API

В типичных ответах (`GET` списка, `POST`, `PATCH`, `fill-skus`, `clear-skus`) поле `_id` и элементы массива `skus` отдаются строками (hex ObjectId). Остальные поля группы — как в модели.

**`GET /api/skugrs/id/:id`:** в `data` нет поля `skus` — только метаданные группы (`_id`, `konkName`, `prodName`, `title`, `url`, `pageUrl`, `isSliced`, даты).
