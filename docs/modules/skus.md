# Модуль Skus (SKU конкурентов)

## Описание модуля

Модуль `skus` хранит карточки товаров конкурентов (SKU) и предоставляет базовые CRUD-операции. Каждая запись связывает конкурента (`konkName`) и производителя (`prodName`) с названием товара, ссылкой на страницу конкурента и опциональным артикулом `btradeAnalog`.

Зарезервированный ключ производителя **`newsku`** используется как временный `prodName` для карточек, впервые попавших в систему со страниц «Новинки» (товарные группы с этим производителем). Как только тот же товар встречается при парсинге обычной товарной группы с реальным производителем, `prodName` у SKU обновляется на производителя этой группы (логика в `fill-skus` модуля skugrs). Членство в группах «Новинки» при этом само не снимается: ручная зачистка ссылок на уже промоутнутые карточки — **POST `/api/skugrs/purge-promoted-from-newsku`**. Пока карточка числится только под `newsku`, её смысл — площадка до классификации по реальному бренду.

## Сущности модуля

### Sku (Товар конкурента)

Sku — документ, описывающий единицу товара конкурента. Поля:

- `konkName`: string — имя-ключ конкурента
- `prodName`: string — имя-ключ производителя
- `productId`: string — канонический ключ `{konkLower}-{rawId}` с листинга, уникальный
- `artikul`: string — артикул/код с карточки товара конкурента (не `productId` и не `btradeAnalog`), по умолчанию `""`
- `btradeAnalog`: string — аналог артикула BTrade, по умолчанию `""`
- `title`: string — название товара
- `url`: string — ссылка на страницу товара у конкурента (уникальная)
- `imageUrl`: string — URL изображения товара (по умолчанию `""`)
- `isInvalid`: boolean — по умолчанию `false`; `true`, если в последнем недельном прогоне крона за **7 подряд** календарных дней среза (ключ даты как у `SkuSliceMonth`) для этого `konkName` и `productId` в каждом из дней есть точка в `days[YYYY-MM-DD]` с одновременно `stock === -1` и `price === -1`. Если в один из дней точки нет — условие не выполняется, флаг сбрасывается в `false`.
- `_id`, `createdAt`, `updatedAt`: системные поля MongoDB

## Связи между сущностями

Модуль не содержит жёстких внешних ключей на уровне БД, но использует строковые ключи `konkName` и `prodName` для доменной связи с модулями конкурентов и производителей. Принадлежность к товарным группам выражается только со стороны модуля **skugrs**: в документе `Skugr` в массиве `skus` хранятся ссылки на `_id` документов `Sku`. При удалении SKU по API соответствующие значения удаляются из массивов `skus` всех групп, где этот товар фигурировал. В ответе **GET `/api/skus/id/:id`** для удобства клиента к карточке добавляется вычисляемое поле со списком всех групп (`Skugr`), в чьих массивах `skus` есть этот SKU; в самой схеме `Sku` этого поля нет.

## Концепции и принятые решения

### Уникальность `url`

Для предотвращения дублей карточек установлен уникальный индекс по `url`.

### Дефолт для `btradeAnalog`

Поле `btradeAnalog` всегда присутствует в документе и имеет значение `""`, если аналог не назначен.

### Поле `imageUrl`

Строка с URL картинки; при отсутствии в запросе или при создании через API без поля — `""`. При массовом заполнении из `fill-skus` значение приходит из парсера группы конкурента.

### Поле `artikul`

Код товара на сайте конкурента (лейблы вроде «Артикул» / «Код» / reference). Отличается от `productId` (внутренний id листинга в каноническом виде) и от `btradeAnalog` (связь с ассортиментом BTrade). Listing fill поле не заполняет. При live-stock scrape и при Air client slice ingest (HTML карточки) бэкенд пишет `artikul` **только если** в документе ещё пусто (`""` / отсутствует) — scrape не перезаписывает уже заполненное. У sharte поля на странице нет — значение остаётся пустым. Create/PATCH и fix-incorrect могут задать вручную. UX для клиента: [frontend: sku-artikul](../frontend/sku-artikul.md).

### Чтение с фильтрами и пагинацией

Список SKU поддерживает:

- фильтры по `konkName` и `prodName`;
- опциональный `search` — регистронезависимый поиск по подстроке в `title`, `productId` или `artikul`;
- опционально `isInvalid` (`true` / `false` в query) и `createdFrom` (`YYYY-MM-DD`) — «новинки» не раньше этой даты;
- опционально признак «ни в одной товарной группе» — выборка SKU, чей `_id` не входит ни в один массив `skugr.skus` (для пустого объединения групп условие трактуется так, чтобы не выбирать по ошибке все документы коллекции);
- пагинацию через `page` и `limit`;
- возврат блока `pagination` в ответе.

Массовое удаление таких «свободных» от групп SKU выполняется отдельным endpoint с теми же опциональными фильтрами по полям карточки, без пагинации.

### Крон `SkuInvalid`

Раз в неделю (воскресенье 14:00 `Europe/Kyiv`, см. `startSkuInvalidFlagCron`) сначала закрываются внутренние дырки `SkuSliceMonth` за текущий и предыдущий календарный месяц, затем выполняется пересчёт `isInvalid` для всех SKU по правилу выше. Inactive konks в fill дырок и sync флага не входят. Поле не задаётся через create/update API. Внеплановый fill за период и тот же sync флага — ApiTask `sku-slices.fill-holes.run`.

### Роли доступа

- чтение (`GET`) — роль USER;
- создание и обновление (`POST`, `PATCH`) — роль ADMIN;
- удаление (`DELETE`) — роль PRIME.

Массовое создание SKU при привязке к группе конкурента выполняется через **POST `/api/skugrs/id/:id/fill-skus`**. Для Air при idle — **POST `/api/skugrs/client/:konkName/id/:id/fill-page`** (см. [модуль Skugrs](./skugrs.md) и [API Skugrs](../api/skugrs.md)). Balun и dojdevik заморожены: fill и live scrape по ним не выполняются, каталог и история срезов читаются.

Список SKU конкретной группы (по id из поля `skugr.skus`) — **GET `/api/skus/by-skugr/:skugrId`** с пагинацией и тем же `search`, см. [API Skus](../api/skus.md).

### Live-остаток и цена

Эндпоинт **GET `/api/skus/id/:id/stock`** по запросу опрашивает сайт конкурента: по `konkName` выбирается скрапер, по `url` карточки читаются актуальные `stock` и `price`. Это не данные из `SkuSliceMonth` и не Btrade — только live-снимок для карточки SKU на фронте. Ответ по-прежнему `{ stock, price }`; побочно при пустом `Sku.artikul` скрапер может один раз заполнить артикул с HTML (кроме sharte). Поддерживаются air, yumi, yumin, sharte, perfect, svbum, partymall, balun2027. Для partymall live читает страницу товара и отдаёт витринные пачки и цену пачки, без перевода в штуки. Для svbum и balun2027 live читает страницу товара и отдаёт штучный остаток и цену за штуку. Для idle `air` live не ходит на сайт и даёт 404/`-1`. Для inactive `balun` / `dojdevik` live отвечает 400 unsupported. Weekly invalid sync inactive SKU не пересчитывает — текущие `isInvalid` остаются. `DELETE .../invalid` для этих konk падает задачей; `all` их SKU не удаляет. Ручное дозаполнение срезов — [frontend: client-scrape-compensation](../frontend/client-scrape-compensation.md). Подробности live UX — [frontend: sku-live-stock](../frontend/sku-live-stock.md); artikul — [frontend: sku-artikul](../frontend/sku-artikul.md).

## API эндпоинты

- `GET /api/skus` — список SKU с пагинацией и фильтрами (в т.ч. только не входящие ни в одну группу)
- `GET /api/skus/by-skugr/:skugrId` — SKU группы по id `skugr` (множество `_id` из `skugr.skus`)
- `GET /api/skus/id/:id` — получение SKU по id
- `GET /api/skus/id/:id/stock` — live остаток и цена с сайта конкурента по `url` SKU
- `POST /api/skus` — создание SKU
- `PATCH /api/skus/id/:id` — частичное обновление SKU
- `DELETE /api/skus/id/:id` — удаление SKU с удалением ссылки на этот id из всех `skugr.skus`
- `DELETE /api/skus/not-in-any-skugr` — удаление всех SKU, не привязанных ни к одной группе (с опциональным сужением по полям списка)
- Excel новинок и invalid — [sku-excel-reports](../api/sku-excel-reports.md) (`/api/sku-excel-reports/catalog/...`)
- Excel/pie по произвольному мультивыбору SKU — [frontend: sku-selection-reports](../frontend/sku-selection-reports.md) (kinds `sku-selection-stock` / `sku-selection-sales`, `POST .../selection/skus-pie`)
- `DELETE /api/skus/konk/:konkName/invalid` — удаление всех невалидных SKU конкурента; путь **`all`** — все невалидные по всем конкурентам (PRIME)

## Формат данных Sku

- `_id`: string (MongoDB ObjectId)
- `konkName`: string
- `prodName`: string
- `productId`: string
- `artikul`: string
- `btradeAnalog`: string
- `title`: string
- `url`: string (unique)
- `imageUrl`: string
- `isInvalid`: boolean
- `createdAt`: Date
- `updatedAt`: Date
