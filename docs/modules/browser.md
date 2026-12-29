# Модуль Browser (Скрапинг витрин конкурентов)

## Описание модуля

Модуль `browser` — HTTP-слой для получения остатков и цен с сайтов конкурентов. Он не хранит собственных сущностей в MongoDB, а предоставляет:

- **прямые API-эндпоинты** для запроса stock/price по URL или артикулу;
- **библиотеки парсинга**, которые вызывают cron-задачи срезов, модули `skus`, `arts`, `skugrs` и компенсирующие SKU-срезы.

Организация кода — **по конкуренту** (`air/`, `perfect/`, …), плюс производитель Grabo в `browser/grabo/`, остаточный тип ошибки rate-limit в `browser/promua/` и утилиты в `browser/utils/`.

## Поддерживаемые конкуренты

| Конкурент       | Путь                                                                     | HTTP-эндпоинт                            |
| --------------- | ------------------------------------------------------------------------ | ---------------------------------------- |
| air             | [`src/modules/browser/air/`](../../src/modules/browser/air/)             | `GET /api/browser/air/stock`             |
| perfect         | [`src/modules/browser/perfect/`](../../src/modules/browser/perfect/)     | `GET /api/browser/perfect/stock`         |
| sharte          | [`src/modules/browser/sharte/`](../../src/modules/browser/sharte/)       | `GET /api/browser/sharte/stock`          |
| sharik (Btrade) | [`src/modules/browser/sharik/`](../../src/modules/browser/sharik/)       | `GET /api/browser/sharik/stock/:artikul` |
| yumi            | [`src/modules/browser/yumi/`](../../src/modules/browser/yumi/)           | `GET /api/browser/yumi/stock`            |
| yumin           | [`src/modules/browser/yumin/`](../../src/modules/browser/yumin/)         | `GET /api/browser/yumin/stock`           |
| svbum           | [`src/modules/browser/svbum/`](../../src/modules/browser/svbum/)         | `GET /api/browser/svbum/stock`           |
| partymall       | [`src/modules/browser/partymall/`](../../src/modules/browser/partymall/) | `GET /api/browser/partymall/stock`       |
| balun2027       | [`src/modules/browser/balun2027/`](../../src/modules/browser/balun2027/) | `GET /api/browser/balun2027/stock`       |

Каждая папка конкурента содержит `controllers/` и `utils/get*StockData.ts` с логикой разбора HTML/DOM/JSON конкретного сайта.

## Связи между модулями

- **sku-slices / skus:** опрос SKU (air, yumi, yumin, sharte, perfect) страницами товаров. Svbum, partymall и balun2027 live остаются страницей товара; ночной и компенсирующий срез этих konk идут листингом товарных групп. При idle Air сервер к витрине не ходит: stock/live дают `-1/-1`, ночной срез сразу пишет `-1/-1` без обхода SKU. Дозаполнение — client-ingestion HTML. Старый Prom `balun` и dojdevik неактивны: live/stock/group fetch закрыты, история в Mongo только читается. Server compensation для air/yumi/balun/dojdevik выключена.
- **analogs / analog-slices:** удалены из продукта (2026-11-07).
- **btrade-slices / arts / dels / defs:** остатки sharik через bulk `product_rests` (`actualQuantity` для live, `sliceQuantity` для daily btrade-slice).
- **skugrs:** обход страниц групп для наполнения SKU (`group-products`); Air listing при `AIR_IDLE_MODE` с сервера не ходит — client-ingest. Balun/dojdevik listing не вызывается.
- **grabo-skus:** полный обход каталога производителя Grabo (sitemap → категории → карточки) через `browser/grabo`.
- **slice-compensation:** sku-konk — повторный опрос через stock-утилиты SKU; group-konk (`balun2027`, `partymall`, `svbum`) — переобход листингов групп с invalid точками. Air, yumi, balun и dojdevik из compensation исключены.

## Концепции и принятые решения

### Общий HTTP-клиент

[`browserRequest.ts`](../../src/modules/browser/utils/browserRequest.ts) — singleton axios с browser-like заголовками и таймаутом 30 с. Большинство конкурентных парсеров (кроме Air stock и сложных потоков вроде Perfect) вызывают его напрямую.

### Air: dual-path (server + client)

**Primary:** серверный scrape через `getAirStockData` → `fetchPageHtml` с transport `impit` (Chrome TLS/HTTP fingerprint + `tough-cookie` jar), origin warm-up и Referer на product GET; при ответе WAF adm.tools («Захищена сторінка», в т.ч. HTTP 200 с HTML-заглушкой) Impit сам POST’ит ack — актуальный JSON `__ack` или legacy FormData `___ack` — и повторяет GET. HTTP-прокси для Air сейчас выключен (`AIR_HTTP_PROXY_ENABLED = false`): egress прямой с хоста; env `AIR_HTTP_PROXY_URL` игнорируется, пока флаг снова не включат. Cloudflare origin-error **520–526** → `ORIGIN_BLOCKED` (не глотается в `-1/-1`): warm-up с таким статусом не продолжает к product; основной SKU-срез обрывается, хвост не пишется. Origin warm-up на одном Impit-клиенте (тот же proxy-key) выполняется один раз на origin — повторные product GET того же origin skip’ают warm-up. **Ночной Air SKU-срез** между чанками (после каждых 1000 fetch) вызывает `resetImpitClientCache()` — сброс in-memory Impit-клиента и warmed origins, новая cookie-сессия на следующем чанке; между запросами — паузы каждые 10 и 100 fetch. Публичный `GET /api/browser/air/stock`, live stock sku/analog и cron первичных срезов используют этот путь; server compensation для Air выключена (см. [slice-compensation](slice-compensation.md)). Парсер HTML — [`readAirProductFromHtml`](../../src/modules/browser/air/utils/air-product-page-from-html/readAirProductFromHtml.ts).

**Secondary:** client-ingestion в [sku-slices](sku-slices.md) — расширение/браузер открывает first-party страницу, frontend шлёт HTML на backend; тот же парсер. Канал — основной способ дозаполнить хвост после `ORIGIN_BLOCKED` или missing/`-1`, без повторного серверного молотка.

Air **group listing** (наполнение SKU) при выключенном idle идёт через тот же Impit-путь (`fetchPageHtml` + cookie jar + adm.tools ack solver): один origin warm-up, затем страницы листинга с Referer; прокси выключен тем же флагом. Warm-up с `ORIGIN_BLOCKED` прерывает crawl. При `AIR_IDLE_MODE` `getAirGroupPagesProducts` бросает `AirServerIdleError` без сети; refill — [клиентский scrape](../frontend/client-scrape-compensation.md).

### Sharik: product_rests через HTTP-прокси

Единый источник остатков/цен sharik.ua — страница `product_rests/{seed}/` (формат строки `artikul = actualQuantity; sliceQuantity; price`). Парсинг, fetch и in-memory cache TTL ~1ч — в `browser/sharik/utils/product-rests`. `getSharikStockData` читает `actualQuantity` из кэша; `nameukr` для single lookup — из Art. Запросы идут через `SHARIK_HTTP_PROXY_URL` при `SHARIK_HTTP_PROXY_ENABLED = true`; без env — прямой egress.

Результаты stock-scrape пишутся в info-лог (`browser stock result`: konk, link, stock, price, ok) с лимитом ≤20 сообщений в минуту на process; ошибки fetch — отдельно через `logBrowserError`.

### Prom.ua company site (неактивные balun / dojdevik)

Сервер больше не ходит на витрины Balun и Dojdevik: нет stock-геттеров, нет browser HTTP-маршрутов, нет client-ingest. В `browser/promua/` остался только тип `PromUaRateLimitedError` для старых catch-путей. Общий listing-парсер `parsePromUaGroupListingProducts` живёт в `group-pages` и по-прежнему используется yumi.

### Perfect: остаток без удержания склада

Карточка PerfectParty — PrestaShop 1.7. Add-to-cart пишет гостевую корзину и **глобально** уменьшает `StockAvailable`, пока запись в `ps_cart` жива. Cookies запроса эфемерны, поэтому чужой зависший резерв после деплоя снять нельзя — только не создавать новый.

Порядок опроса: `data-product.quantity` текущей комбинации на GET карточки; если quantity нет и страница не OOS — ajax `action=refresh` на URL карточки (склад не трогает); add-to-cart только если refresh не отдал quantity, сразу `delete=1` в той же сессии. `html-oos` — когда quantity нет и карточка реально распродана. OOS у related-миниатюр не затирает живой остаток основной позиции.

HTTP stock (GET карточки + ajax refresh/cart/token): флаг `PERFECT_HTTP_PROXY_ENABLED` (сейчас **выключен** — временный эксперимент прямого egress без proxy RTT; Sharik по-прежнему на своём `SHARIK_HTTP_PROXY_URL`). Когда флаг снова включат — тот же UA HTTP-прокси, что Sharik. Датацентровый egress (Railway) без прокси часто получает HTTP 403 без HTML карточки; сейчас это soft `-1/-1` (срез **не** abort’ится и проходит весь каталог). Consecutive-invalid abort у Perfect снят. На Railway без прокси ожидаемы массовые `-1` до возврата прокси или другого обхода DC-блока.

Фасовка («Штук в упаковці») читается из узлов infoblock карточки или строки характеристик, не из сплошного текста `#main`: иначе соседнее описание вида «100 мл…» склеивается с «1» в ложный pack `1100` и раздувает остаток / роняет цену за штуку.

### Svbum: цена за штуку с карточки OpenCart

Источник live и leftover — HTML главной карточки `sviatobum.ua` (`#product` + `h1.page-title`). JSON-LD не используется: на скидке он отдаёт старую цену выбранного по умолчанию варианта, на soldout врёт `InStock`. Блоки рекомендаций игнорируются. Листинг group-среза читает те же величины с карточек категории, без захода на страницу товара.

Если есть radio-варианты упаковки (`упаковка (Nшт)`), цена — цена за штуку самой мелкой фасовки, даже если она OOS; остаток — сумма `qty пачек × N` по всем разобранным вариантам. Без вариантов: `data-product-quantity` и `.price-new` (`data-special` иначе `data-price`); фасовка `N шт` из заголовка делит цену и умножает остаток, только когда вариантов нет. Карточка, страница товара и live отдают одни и те же штучные значения.

`getSvbumStockData` ходит через `fetchPageHtml` с `konkName: "svbum"` — транспорт можно сменить через `BROWSER_TRANSPORT_BY_KONK` без правки кода. Обход товарных групп (`getSvbumGroupPagesProducts` для fill, `getSvbumGroupSliceCards` для среза) тем же транспортом: карточки `li.product-layout`, `productId` с `button[data-p_id]`; пагинация по `rel=next` или «Вперед», query-фильтр `ocf` с первой страницы группы мержится на следующие (сайт его выкидывает из `rel=next`). Fill берёт только identity; срез дополнительно читает остаток и цену. Неразобранные stock/price на листинге дают `-1/-1`, identity для fill сохраняется. Гайд для UI: [frontend: svbum](../frontend/svbum.md).

### Balun2027: кастомная CMS balun.ua

Это новый конкурент `balun2027`, не inactive Prom `balun` / `balun.com.ua`. HTML приходит в первом GET. Live и leftover читают карточку `#uid_product[product_id]`: остаток `.avail[_count_avail]` как есть (включая `100000`, OOS `0`), цена `.block_price .price b[is_money]`, артикул первой `.code_plate` «Код:» (вторая плашка — штрихкод). JSON-LD не используется.

Листинг: карточки `a.item[product_id]`. Fill берёт identity и артикул из `.parameter` «Код:». Group-срез дополнительно читает видимую цену `.inf .price b[is_money]` (скидка; не `.price_multi span[price]`, где на аутлете остаётся старая цена) и остаток `input[max]` / `.to_cart input[max]`. Нет qty и `item_avail_2` / «Очікується» → остаток `0`, цена сохраняется. Картинка `img[data-src]`: filename → `https://balun.ua/media/{filename}`. Пагинация `#uid_pager a[href]` и `?page=N` без `rel=next`; pager обрезан, следующая страница = `current+1`, пока `current` меньше максимального номера в pager. Default `maxPages` 200.

`getBalun2027StockData` и обход групп — `fetchPageHtml` с `konkName: "balun2027"`.

### Partymall: OpenCart / oct_deals (partymall.ua)

Источник стока live — HTML главной карточки (`#product`). Цена витрины — `.ds-product-main-price .ds-price-new` (базовая/акционная; оптовые ступени `.product-discount-line` игнорируются). В тексте цены допускается пробел тысяч, включая nbsp. Остаток на витрине — число упаковок из `.ds-product-main-stock` (включая `0` при OOS). Кратность «Кількість в упаковці» больше не делит цену и не умножает остаток: live и срезы хранят сырые витринные пачки и цену пачки. Artikul — `#product-model-*` (не SEO `код:` из `<title>`). Характеристика pack читается только скриптом пересчёта старой истории.

`getPartymallStockData` и обход групп — `fetchPageHtml` с `konkName: "partymall"`. Листинг fill: `.ds-category-products .ds-module-item[data-pid]` (кроме `0000`), identity-поля. Листинг group-среза дополнительно берёт `.ds-module-price .ds-price-new` (с пробелом тысяч) и `.ds-module-stock` (`Немає в наявності` → остаток `0`). Пагинация `rel=next`, `ocf` мержится с первой страницы; страница с `.error-404-wrapper` — пустой набор / stop.

### Multi-transport (`http` | `impit` | `playwright`)

Общая точка входа — [`fetchPageHtml`](../../src/modules/browser/utils/fetchPageHtml.ts):

- транспорт `http` — axios (`browserGet`);
- транспорт `impit` — HTTP-клиент с browser TLS/HTTP fingerprint (`impitGet`), cookie jar между запросами одного клиента, без Chromium; при challenge adm.tools — solver ack (`__ack` JSON / legacy `___ack` FormData) + retry; статусы Cloudflare 520–526 → типизированный `ORIGIN_BLOCKED`;
- транспорт `playwright` — headless Chromium (`page.goto` → HTML), lazy singleton, лимит параллелизма.

Приоритет выбора транспорта: явный параметр вызова → карта env `BROWSER_TRANSPORT_BY_KONK` по `konkName` → `http`. Формат карты: пары `konk:transport` через запятую (например `air:impit,yumi:http`). Невалидные значения игнорируются с предупреждением в лог. Лимит параллельных Playwright-страниц — `BROWSER_PLAYWRIGHT_CONCURRENCY` (по умолчанию 2). Режим headless — `BROWSER_PLAYWRIGHT_HEADLESS` (`true` / `false` / `shell`).

На машине/сервере, где реально используется transport `playwright`, нужен установленный Chromium: `npx playwright install chromium`. Обычный boot и тесты без вызова Playwright-пути браузер не поднимают. Пакет `impit` тянет prebuilt native binary под платформу.

Air stock явно задаёт `transport: "impit"`, origin warm-up и Referer/`Sec-Fetch-Site` (session soft-block WAF). Perfect stock использует `getBrowserAxios` напрямую (cookie jar) и может вешать per-request HttpsProxyAgent при `PERFECT_HTTP_PROXY_ENABLED` (сейчас off). Svbum, Partymall и Balun2027 stock / crawl листинга групп — `fetchPageHtml` (`konkName: "svbum"` / `"partymall"` / `"balun2027"`), на них влияет `BROWSER_TRANSPORT_BY_KONK`. Остальные `get*StockData` и default crawl листингов по-прежнему идут через `browserGet`; env на них **не влияет**, пока getter не переведён на `fetchPageHtml`.

### Сентинельные значения

При недоступности данных парсеры возвращают `stock: -1`, `price: -1`. Это общий контракт срезов (см. модуль [`slices`](slices.md)): `-1` означает «данных нет». Компенсирующий cron пытается перезапросить такие позиции у конкурентов, не исключённых из compensation (Air — нет; хвост через client-ingest). Cloudflare `ORIGIN_BLOCKED` при сборе среза не превращается в массовые `-1` по хвосту — цикл обрывается.

### Shared utils (каталог)

Перед новым хелпером — проверить этот каталог. Cross-konk / инфраструктура → `browser/utils/`. Один konk → `<konk>/utils/<kebab>/`. Оркестратор (`get*StockData`) не содержит локальных `function`.

#### `browser/utils/`

| Утилита                      | Путь                                          | Когда брать                                                                    |
| ---------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------ |
| `toMoney`                    | `utils/to-money/`                             | Округление цены до 2 знаков (пересчёт истории partymall и любые денежные поля) |
| `parseStrippedDecimal`       | `utils/parse-stripped-decimal/`               | Число из «грязной» строки цены                                                 |
| `decodeHtmlEntities`         | `utils/decode-html-entities/`                 | HTML-entities в title/тексте                                                   |
| `parseJsonHtmlAttribute`     | `utils/parse-json-html-attribute/`            | JSON из HTML-атрибута                                                          |
| `tryParseJsonRecord`         | `utils/try-parse-json-record/`                | Безопасный parse в plain object                                                |
| `resolveHrefAgainstBase`     | `utils/resolve-href-against-base/`            | Относительный href → absolute                                                  |
| `resolveLazyListingImage`    | `utils/resolve-lazy-listing-image/`           | Картинка листинга (lazy placeholder / srcset / data-src)                       |
| `mergeResponseCookies`       | `utils/merge-response-cookies/`               | Merge `Set-Cookie` / Cookie header                                             |
| `parseHttpProxyUrl`          | `utils/parse-http-proxy-url/`                 | Proxy URL → axios proxy config                                                 |
| `createHttpsProxyAgent`      | `utils/create-https-proxy-agent/`             | `HttpsProxyAgent` из proxy URL                                                 |
| `sleep`                      | `utils/sleep.ts`                              | Async delay                                                                    |
| `browserRequest`             | `utils/browserRequest.ts`                     | Shared axios, `browserGet`, `logBrowserError`                                  |
| `fetchPageHtml`              | `utils/fetchPageHtml.ts`                      | Multi-transport HTML GET                                                       |
| `resolveBrowserTransport`    | `utils/resolveBrowserTransport.ts`            | Выбор http/impit/playwright                                                    |
| `impitGet` / `playwrightGet` | `utils/impitGet.ts`, `utils/playwrightGet.ts` | Транспортные GET                                                               |
| `createFreshImpitClient`     | `utils/impitGet.ts`                           | Эфемерный Impit без кэша и без proxy                                           |
| `admToolsChallenge`          | `utils/adm-tools-challenge/`                  | Detect/solve adm.tools challenge                                               |
| `logBrowserStockResult`      | `utils/logBrowserStockResult.ts`              | Rate-limited stock result log                                                  |
| `browserOriginBlockedError`  | `utils/browserOriginBlockedError.ts`          | CF 520–526 / ORIGIN_BLOCKED                                                    |

#### `browser/promua/`

| Утилита                  | Путь                                | Когда брать |
| ------------------------ | ----------------------------------- | ----------- |
| `PromUaRateLimitedError` | `promua/promua-rate-limited-error/` | HTTP 429    |

#### Group pages

[`group-pages/`](../../src/modules/browser/group-pages/) — инфраструктура постраничного crawl HTML-листингов:

- `crawlHtmlGroupListingPages` — pagination, dedupe по productId, `link[rel=next]`; опциональная подмена GET через `getHtml`;
- `parsePromUaGroupListingProducts` — Prom.ua-совместимый парсер;
- throttle 800–1600 мс между страницами.

Per-competitor обёртки: `get*GroupPagesProducts` + Zod-схема (`groupUrl`, `maxPages`). Grabo listing — `getGraboListingProducts`: пагинация только по `rel="next"` в `nav.archive-links.pages` (`rel="last"` на сайте врёт). Категории каталога — `parseGraboSitemapCategoryUrls` из `.site-map li.nav900`. Сбор URL карточек — `collectGraboCatalogProductUrls`.

### Group products (диспетчер)

[`group-products/fetchGroupProductsByKonkName`](../../src/modules/browser/group-products/fetchGroupProductsByKonkName.ts) маршрутизирует запрос к нужному конкуренту. Поддерживаются: yumi, yumin, air, sharte, perfect, svbum, partymall, balun2027. Sharik, inactive balun и dojdevik не поддерживаются для group-products.

Возвращает `GroupBrowserProduct[]`: `{ title, url, imageUrl, productId }` и опциональный `artikul`, если листинг его отдал — для создания SKU в `skugrs`. У Yumin артикул берётся из поля `sku` ответа листинга; пустой `sku` в карточку не попадает.

## HTTP

Базовый путь: `/api/browser`. Публичные GET-маршруты (без JWT) — см. [матрицу доступа](../api/access-matrix.md).

Подробные форматы запросов и ответов — в [API документации](../api/browser.md).
