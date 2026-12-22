# Модуль Browser (Скрапинг витрин конкурентов)

## Описание модуля

Модуль `browser` — HTTP-слой для получения остатков и цен с сайтов конкурентов. Он не хранит собственных сущностей в MongoDB, а предоставляет:

- **прямые API-эндпоинты** для запроса stock/price по URL или артикулу;
- **библиотеки парсинга**, которые вызывают cron-задачи срезов, модули `skus`, `arts`, `skugrs` и компенсирующие SKU-срезы.

Организация кода — **по конкуренту** (`air/`, `balun/`, `perfect/`, …), плюс производитель Grabo в `browser/grabo/`, общий слой Prom.ua company site в `browser/promua/` и утилиты в `browser/utils/`.

## Поддерживаемые конкуренты

| Конкурент       | Путь                                                                     | HTTP-эндпоинт                            |
| --------------- | ------------------------------------------------------------------------ | ---------------------------------------- |
| air             | [`src/modules/browser/air/`](../../src/modules/browser/air/)             | `GET /api/browser/air/stock`             |
| balun           | [`src/modules/browser/balun/`](../../src/modules/browser/balun/)         | `GET /api/browser/balun/stock`           |
| perfect         | [`src/modules/browser/perfect/`](../../src/modules/browser/perfect/)     | `GET /api/browser/perfect/stock`         |
| sharte          | [`src/modules/browser/sharte/`](../../src/modules/browser/sharte/)       | `GET /api/browser/sharte/stock`          |
| sharik (Btrade) | [`src/modules/browser/sharik/`](../../src/modules/browser/sharik/)       | `GET /api/browser/sharik/stock/:artikul` |
| yumi            | [`src/modules/browser/yumi/`](../../src/modules/browser/yumi/)           | `GET /api/browser/yumi/stock`            |
| yumin           | [`src/modules/browser/yumin/`](../../src/modules/browser/yumin/)         | `GET /api/browser/yumin/stock`           |
| svbum           | [`src/modules/browser/svbum/`](../../src/modules/browser/svbum/)         | `GET /api/browser/svbum/stock`           |
| dojdevik        | [`src/modules/browser/dojdevik/`](../../src/modules/browser/dojdevik/)   | `GET /api/browser/dojdevik/stock`        |
| partymall       | [`src/modules/browser/partymall/`](../../src/modules/browser/partymall/) | `GET /api/browser/partymall/stock`       |

Каждая папка конкурента содержит `controllers/` и `utils/get*StockData.ts` с логикой разбора HTML/DOM/JSON конкретного сайта.

## Связи между модулями

- **sku-slices / skus:** опрос SKU (air, balun, yumi, yumin, sharte, perfect, svbum, dojdevik, partymall). При idle Air и Prom company site сервер к витрине не ходит: stock/live/ночной срез дают `-1/-1`. Дозаполнение — client-ingestion HTML (+ cart для in-stock Prom). Server compensation для air/balun/dojdevik выключена.
- **analogs / analog-slices:** удалены из продукта (2026-11-07).
- **btrade-slices / arts / dels / defs:** остатки sharik через bulk `product_rests` (`actualQuantity` для live, `sliceQuantity` для daily btrade-slice).
- **skugrs:** обход страниц групп для наполнения SKU (`group-products`); Air listing при `AIR_IDLE_MODE` и Prom listing при `PROMUA_IDLE_MODE` с сервера не ходят — client-ingest.
- **grabo-skus:** полный обход каталога производителя Grabo (sitemap → категории → карточки) через `browser/grabo`.
- **slice-compensation:** повторный опрос через stock-утилиты SKU; air, balun и dojdevik из compensation исключены.

## Концепции и принятые решения

### Общий HTTP-клиент

[`browserRequest.ts`](../../src/modules/browser/utils/browserRequest.ts) — singleton axios с browser-like заголовками и таймаутом 30 с. Большинство конкурентных парсеров (кроме Air stock, Prom company site Balun/Dojdevik и сложных потоков вроде Perfect) вызывают его напрямую.

### Air: dual-path (server + client)

**Primary:** серверный scrape через `getAirStockData` → `fetchPageHtml` с transport `impit` (Chrome TLS/HTTP fingerprint + `tough-cookie` jar), origin warm-up и Referer на product GET; при ответе WAF adm.tools («Захищена сторінка», в т.ч. HTTP 200 с HTML-заглушкой) Impit сам POST’ит ack — актуальный JSON `__ack` или legacy FormData `___ack` — и повторяет GET. HTTP-прокси для Air сейчас выключен (`AIR_HTTP_PROXY_ENABLED = false`): egress прямой с хоста; env `AIR_HTTP_PROXY_URL` игнорируется, пока флаг снова не включат. Cloudflare origin-error **520–526** → `ORIGIN_BLOCKED` (не глотается в `-1/-1`): warm-up с таким статусом не продолжает к product; основной SKU-срез обрывается, хвост не пишется. Origin warm-up на одном Impit-клиенте (тот же proxy-key) выполняется один раз на origin — повторные product GET того же origin skip’ают warm-up. **Ночной Air SKU-срез** между чанками (после каждых 1000 fetch) вызывает `resetImpitClientCache()` — сброс in-memory Impit-клиента и warmed origins, новая cookie-сессия на следующем чанке; между запросами — паузы каждые 10 и 100 fetch. Публичный `GET /api/browser/air/stock`, live stock sku/analog и cron первичных срезов используют этот путь; server compensation для Air выключена (см. [slice-compensation](slice-compensation.md)). Парсер HTML — [`readAirProductFromHtml`](../../src/modules/browser/air/utils/air-product-page-from-html/readAirProductFromHtml.ts).

**Secondary:** client-ingestion в [sku-slices](sku-slices.md) — расширение/браузер открывает first-party страницу, frontend шлёт HTML на backend; тот же парсер. Канал — основной способ дозаполнить хвост после `ORIGIN_BLOCKED` или missing/`-1`, без повторного серверного молотка.

Air **group listing** (наполнение SKU) при выключенном idle идёт через тот же Impit-путь (`fetchPageHtml` + cookie jar + adm.tools ack solver): один origin warm-up, затем страницы листинга с Referer; прокси выключен тем же флагом. Warm-up с `ORIGIN_BLOCKED` прерывает crawl. При `AIR_IDLE_MODE` `getAirGroupPagesProducts` бросает `AirServerIdleError` без сети; refill — [клиентский scrape](../frontend/client-scrape-compensation.md).

### Sharik: product_rests через HTTP-прокси

Единый источник остатков/цен sharik.ua — страница `product_rests/{seed}/` (формат строки `artikul = actualQuantity; sliceQuantity; price`). Парсинг, fetch и in-memory cache TTL ~1ч — в `browser/sharik/utils/product-rests`. `getSharikStockData` читает `actualQuantity` из кэша; `nameukr` для single lookup — из Art. Запросы идут через `SHARIK_HTTP_PROXY_URL` при `SHARIK_HTTP_PROXY_ENABLED = true`; без env — прямой egress.

Результаты stock-scrape пишутся в info-лог (`browser stock result`: konk, link, stock, price, ok) с лимитом ≤20 сообщений в минуту на process; ошибки fetch — отдельно через `logBrowserError`.

### Prom.ua company site: общий cart clamp (`promua/`)

Платформенный слой [`browser/promua/`](../../src/modules/browser/promua/) — общий для company site на Prom.ua (сейчас balun и dojdevik): GraphQL `/bfg/graphql` (`AddProductToCart` → `CartChangeProductQuantity`), CSRF (`csrf_token_company_site` / meta), productId из URL `/p{digits}`, probe qty `10_000_000_000` (чтобы кламп срабатывал и при миллионных остатках). Origin передаётся параметром в `postPromUaGraphql`.

Общий оркестратор стока — `fetchPromUaCompanySiteStock`: Impit GET HTML → cookies/CSRF → add → change probe → снятие позиции qty `0` → `resolvePromUaUnitPrice` → `normalizeOutcome`. Конкуренты передают hooks: `parseHtmlContext` / `resolveHtmlPrice` / `normalizeOutcome` и свой `origin`.

HTML, GraphQL и listing Balun/Dojdevik идут через Impit-клиент, кэшированный по origin витрины (`createFreshImpitClient`: Chrome TLS, свой cookie jar, прямой egress с Railway / хоста). Одна сессия живёт между карточками и страницами листинга того же origin; balun и dojdevik не делят jar. `SHARIK_HTTP_PROXY_URL` к этим витринам не применяется. Клиент не кладётся в общий кэш Air/`impitGet`. После успешного add позиция снимается тем же `CartChangeProductQuantity` с qty `0`: отдельной cartRemove mutation у company site нет, иначе общая корзина упрётся в лимит позиций. OOS HTML с ценой корзину не трогает. Провал cleanup сбрасывает сессию origin, уже снятый остаток не откатывается. HTTP 429 тоже сбрасывает jar origin. Один process-wide mutex не даёт двум Prom-запросам уйти параллельно. Целевой темп карточек — около 700 SKU/час на konk (коридор 600–800): каждый SKU берёт цикл из джиттера 4500–6000 мс, пауза добирает остаток этого цикла; если scrape уже длиннее выпавшего цикла, extra pause 0. HTTP 429 — типизированная ошибка, не сентинель `-1/-1`; live API отвечает 429. One-shot rescale фасовки Dojdevik по-прежнему читает live HTML через axios.

Число остатка на карточке больше не лежит в HTML-аналитике Facebook. Актуальный источник — GraphQL: origin-сессия с GET карточки (`Set-Cookie`), add, change с probe, затем снятие позиции qty `0`. Prom отвечает union `RequestedQuantityRecalculatedType` и клампит qty до склада (`recalculatedQuantity`, reason `EXCEEDS_AMOUNT_OF_PRODUCT_IN_STOCK`). Если qty приняли как есть (`RequestedQuantitySet`), точное число склада неизвестно — сентинель `-1`. Товар, который нельзя заказать (`ProductNotOrderableError` / удалён), даёт stock `0` при живой цене.

OOS-карточка с `[data-qaid="presence_data"]` «Немає в наявності» / «Нет в наличии» и живой HTML-ценой отдаёт stock `0` без GraphQL. Если presence OOS, а цены в HTML нет, пайплайн всё равно идёт в GraphQL.

**Balun:** цена с HTML `data-analytics` (`clerk.price_original`), иначе `[data-qaid="product_price"]`, иначе unit selling из корзины; stock = `recalculatedQuantity` в единицах продажи сайта. Тонкий `getBalunStockData` → runner + `parseBalunHtmlPrice` / `normalizeBalunOutcome`.

**Dojdevik:** цена упаковки с DOM `[data-qaid="product_price"]`, иначе unit selling; packSize — фасовка продаваемой упаковки: характеристика с «пачці» / «упаковці» / «наборі» в `attribute_name` (значение `attribute_value`, в т.ч. `N шт.`; «коробці» игнорируется), иначе описание «Кількість в упаковці N шт», иначе title («по N штук у пакованні» / «(N шт)»), иначе 1; наружу — цена за штуку (`packagePrice / packSize`, 2 знака) и stock в штуках (`packs × packSize`) через `normalizeDojdevikOutcome`. Обход групп — shared `parsePromUaGroupListingProducts`. Гайд для UI: [frontend: dojdevik](../frontend/dojdevik.md).

CSRF для add: токен из HTML, иначе cookie `csrf_token_company_site` в `x-csrftoken`. Cookies и CSRF живут в origin-сессии; после clamp позиция убирается из корзины.

При `PROMUA_IDLE_MODE` `getBalunStockData` / `getDojdevikStockData` сразу возвращают `-1/-1` без сети, listing crawl бросает `PromUaServerIdleError`. Client-ingest читает тот же HTML: OOS с ценой → stock `0` без cart; иначе нужен cart outcome с клиента. In-stock без cart сервер отвергает, остаток не выдумывает.

Soft-fail Prom (`-1/-1`) пишется в warn с причиной: HTTP карточки, пустой HTML, HTTP GraphQL, typename add/change, нет цены, исключение. Лимит ≤20 сообщений в минуту на process. HTML GET ≥ 400 (кроме 429) сразу даёт `-1/-1`, без GraphQL. HTTP 429 на HTML или GraphQL пробрасывается и обрывает slice / compensation / оставшийся Prom fill. Актуально только когда idle выключен.

### Perfect: остаток без удержания склада

Карточка PerfectParty — PrestaShop 1.7. Add-to-cart пишет гостевую корзину и **глобально** уменьшает `StockAvailable`, пока запись в `ps_cart` жива. Cookies запроса эфемерны, поэтому чужой зависший резерв после деплоя снять нельзя — только не создавать новый.

Порядок опроса: `data-product.quantity` текущей комбинации на GET карточки; если quantity нет и страница не OOS — ajax `action=refresh` на URL карточки (склад не трогает); add-to-cart только если refresh не отдал quantity, сразу `delete=1` в той же сессии. `html-oos` — когда quantity нет и карточка реально распродана. OOS у related-миниатюр не затирает живой остаток основной позиции.

HTTP stock (GET карточки + ajax refresh/cart/token): флаг `PERFECT_HTTP_PROXY_ENABLED` (сейчас **выключен** — временный эксперимент прямого egress без proxy RTT; Sharik по-прежнему на своём `SHARIK_HTTP_PROXY_URL`). Когда флаг снова включат — тот же UA HTTP-прокси, что Sharik. Датацентровый egress (Railway) без прокси часто получает HTTP 403 без HTML карточки; сейчас это soft `-1/-1` (срез **не** abort’ится и проходит весь каталог). Consecutive-invalid abort у Perfect снят. На Railway без прокси ожидаемы массовые `-1` до возврата прокси или другого обхода DC-блока.

Фасовка («Штук в упаковці») читается из узлов infoblock карточки или строки характеристик, не из сплошного текста `#main`: иначе соседнее описание вида «100 мл…» склеивается с «1» в ложный pack `1100` и раздувает остаток / роняет цену за штуку.

### Svbum: цена за штуку с карточки OpenCart

Источник — HTML главной карточки `sviatobum.ua` (`#product` + `h1.page-title`). JSON-LD не используется: на скидке он отдаёт старую цену выбранного по умолчанию варианта, на soldout врёт `InStock`. Блоки рекомендаций игнорируются.

Если на карточке есть radio-варианты упаковки (`упаковка (Nшт)`), цена — минимум цены за штуку среди вариантов с остатком > 0, остаток — сумма `qty пачек × N` по тем же in-stock вариантам. Если все варианты OOS — stock `0`, цена с самого дешёвого OOS. Без вариантов: `data-product-quantity` и `.price-new` (`data-special` иначе `data-price`); фасовка `N шт` из заголовка делит цену и умножает остаток, только когда вариантов нет.

`getSvbumStockData` ходит через `fetchPageHtml` с `konkName: "svbum"` — транспорт можно сменить через `BROWSER_TRANSPORT_BY_KONK` без правки кода. Обход товарных групп (`getSvbumGroupPagesProducts`) тем же транспортом: карточки `li.product-layout`, `productId` с `button[data-p_id]`; пагинация по `rel=next` или «Вперед», query-фильтр `ocf` с первой страницы группы мержится на следующие (сайт его выкидывает из `rel=next`). Гайд для UI: [frontend: svbum](../frontend/svbum.md).

### Partymall: OpenCart / oct_deals (partymall.ua)

Источник стока — HTML главной карточки (`#product`). Цена витрины — `.ds-product-main-price .ds-price-new` (базовая/акционная; оптовые ступени `.product-discount-line` игнорируются). Остаток на витрине — число упаковок из `.ds-product-main-stock` (включая `0` при OOS). Фасовка только из характеристики «Кількість в упаковці»: делит цену на pack и умножает stock (`packs × pack` → штуки, `packagePrice / pack` → цена за штуку); без атрибута pack не угадывается из title. Artikul — `#product-model-*` (не SEO `код:` из `<title>`).

`getPartymallStockData` и обход групп — `fetchPageHtml` с `konkName: "partymall"`. Листинг: `.ds-category-products .ds-module-item[data-pid]` (кроме `0000`), пагинация `rel=next`, `ocf` мержится с первой страницы; страница с `.error-404-wrapper` — пустой набор / stop.

### Multi-transport (`http` | `impit` | `playwright`)

Общая точка входа — [`fetchPageHtml`](../../src/modules/browser/utils/fetchPageHtml.ts):

- транспорт `http` — axios (`browserGet`);
- транспорт `impit` — HTTP-клиент с browser TLS/HTTP fingerprint (`impitGet`), cookie jar между запросами одного клиента, без Chromium; при challenge adm.tools — solver ack (`__ack` JSON / legacy `___ack` FormData) + retry; статусы Cloudflare 520–526 → типизированный `ORIGIN_BLOCKED`;
- транспорт `playwright` — headless Chromium (`page.goto` → HTML), lazy singleton, лимит параллелизма.

Приоритет выбора транспорта: явный параметр вызова → карта env `BROWSER_TRANSPORT_BY_KONK` по `konkName` → `http`. Формат карты: пары `konk:transport` через запятую (например `air:impit,balun:http`). Невалидные значения игнорируются с предупреждением в лог. Лимит параллельных Playwright-страниц — `BROWSER_PLAYWRIGHT_CONCURRENCY` (по умолчанию 2). Режим headless — `BROWSER_PLAYWRIGHT_HEADLESS` (`true` / `false` / `shell`).

На машине/сервере, где реально используется transport `playwright`, нужен установленный Chromium: `npx playwright install chromium`. Обычный boot и тесты без вызова Playwright-пути браузер не поднимают. Пакет `impit` тянет prebuilt native binary под платформу.

Air stock явно задаёт `transport: "impit"`, origin warm-up и Referer/`Sec-Fetch-Site` (session soft-block WAF). Balun и Dojdevik stock и listing ходят своим Impit-клиентом напрямую, без `BROWSER_TRANSPORT_BY_KONK` и без `SHARIK_HTTP_PROXY_URL`. Все Prom HTTP этого process сериализуются общим gate: один запрос за раз, пауза ≥300 мс, после HTTP 429 — cooldown. Perfect stock использует `getBrowserAxios` напрямую (cookie jar) и может вешать per-request HttpsProxyAgent при `PERFECT_HTTP_PROXY_ENABLED` (сейчас off). Svbum и Partymall stock / crawl листинга групп — `fetchPageHtml` (`konkName: "svbum"` / `"partymall"`), на них влияет `BROWSER_TRANSPORT_BY_KONK`. Остальные `get*StockData` и default crawl листингов по-прежнему идут через `browserGet`; env на них **не влияет**, пока getter не переведён на `fetchPageHtml`.

### Сентинельные значения

При недоступности данных парсеры возвращают `stock: -1`, `price: -1`. Это общий контракт срезов (см. модуль [`slices`](slices.md)): `-1` означает «данных нет». Компенсирующий cron пытается перезапросить такие позиции у конкурентов, не исключённых из compensation (Air — нет; хвост через client-ingest). Cloudflare `ORIGIN_BLOCKED` и Prom HTTP 429 при сборе среза не превращаются в массовые `-1` по хвосту — цикл обрывается.

### Shared utils (каталог)

Перед новым хелпером — проверить этот каталог. Cross-konk / инфраструктура → `browser/utils/` или `browser/promua/`. Один konk → `<konk>/utils/<kebab>/`. Оркестратор (`get*StockData`) не содержит локальных `function`.

#### `browser/utils/`

| Утилита                      | Путь                                          | Когда брать                                                    |
| ---------------------------- | --------------------------------------------- | -------------------------------------------------------------- |
| `toMoney`                    | `utils/to-money/`                             | Округление цены до 2 знаков (pack→piece и любые денежные поля) |
| `parseStrippedDecimal`       | `utils/parse-stripped-decimal/`               | Число из «грязной» строки цены                                 |
| `decodeHtmlEntities`         | `utils/decode-html-entities/`                 | HTML-entities в title/тексте                                   |
| `parseJsonHtmlAttribute`     | `utils/parse-json-html-attribute/`            | JSON из HTML-атрибута                                          |
| `tryParseJsonRecord`         | `utils/try-parse-json-record/`                | Безопасный parse в plain object                                |
| `resolveHrefAgainstBase`     | `utils/resolve-href-against-base/`            | Относительный href → absolute                                  |
| `resolveLazyListingImage`    | `utils/resolve-lazy-listing-image/`           | Картинка листинга (lazy placeholder / srcset / data-src)       |
| `mergeResponseCookies`       | `utils/merge-response-cookies/`               | Merge `Set-Cookie` / Cookie header                             |
| `parseHttpProxyUrl`          | `utils/parse-http-proxy-url/`                 | Proxy URL → axios proxy config                                 |
| `createHttpsProxyAgent`      | `utils/create-https-proxy-agent/`             | `HttpsProxyAgent` из proxy URL                                 |
| `sleep`                      | `utils/sleep.ts`                              | Async delay                                                    |
| `browserRequest`             | `utils/browserRequest.ts`                     | Shared axios, `browserGet`, `logBrowserError`                  |
| `fetchPageHtml`              | `utils/fetchPageHtml.ts`                      | Multi-transport HTML GET                                       |
| `resolveBrowserTransport`    | `utils/resolveBrowserTransport.ts`            | Выбор http/impit/playwright                                    |
| `impitGet` / `playwrightGet` | `utils/impitGet.ts`, `utils/playwrightGet.ts` | Транспортные GET                                               |
| `createFreshImpitClient`     | `utils/impitGet.ts`                           | Эфемерный Impit без кэша и без proxy                           |
| `admToolsChallenge`          | `utils/adm-tools-challenge/`                  | Detect/solve adm.tools challenge                               |
| `logBrowserStockResult`      | `utils/logBrowserStockResult.ts`              | Rate-limited stock result log                                  |
| `browserOriginBlockedError`  | `utils/browserOriginBlockedError.ts`          | CF 520–526 / ORIGIN_BLOCKED                                    |

#### `browser/promua/`

| Утилита                        | Путь                                      | Когда брать                          |
| ------------------------------ | ----------------------------------------- | ------------------------------------ |
| `extractPromUaProductId`       | `promua/extract-promua-product-id/`       | productId из `/p{digits}`            |
| `extractPromUaCsrfToken`       | `promua/extract-promua-csrf-token/`       | CSRF из HTML/cookie                  |
| `extractPromUaProductArtikul`  | `promua/extract-promua-product-artikul/`  | код с `[data-qaid="product_code"]`   |
| `createPromUaImpitClient`      | `promua/http/`                            | Impit GET/POST, сессия по origin     |
| `wrapPromUaHttpClient`         | `promua/wrap-promua-http-client/`         | serial gate + 429                    |
| `promUaRequestGate`            | `promua/promua-request-gate/`             | mutex, gap 300 мс, cooldown          |
| `PromUaRateLimitedError`       | `promua/promua-rate-limited-error/`       | HTTP 429                             |
| `pacePromUaSku`                | `promua/promua-sku-pace/`                 | цикл ~700 SKU/час, джиттер 4.5–6 с   |
| `fetchPromUaListingHtml`       | `promua/fetch-promua-listing-html/`       | listing HTML через тот же Impit/gate |
| GraphQL queries / post / parse | `promua/cart/`                            | Add/Change/remove cart GraphQL       |
| `parsePromUaHtmlProductPrice`  | `promua/parse-promua-html-product-price/` | цена с `[data-qaid="product_price"]` |
| `isPromUaHtmlOutOfStock`       | `promua/is-promua-html-out-of-stock/`     | presence «Немає в наявності»         |
| `readPromUaGraphqlTypename`    | `promua/read-promua-graphql-typename/`    | `__typename` add/change              |
| `logPromUaStockFailure`        | `promua/log-promua-stock-failure/`        | rate-limited причина `-1/-1`         |
| `resolvePromUaUnitPrice`       | `promua/resolve-promua-unit-price/`       | HTML-цена vs GraphQL unit selling    |
| `fetchPromUaCompanySiteStock`  | `promua/fetch-promua-company-site-stock/` | Общий stock pipeline company site    |

#### Group pages

[`group-pages/`](../../src/modules/browser/group-pages/) — инфраструктура постраничного crawl HTML-листингов:

- `crawlHtmlGroupListingPages` — pagination, dedupe по productId, `link[rel=next]`; опциональная подмена GET через `getHtml`;
- `parsePromUaGroupListingProducts` — Prom.ua-совместимый парсер;
- throttle 800–1600 мс между страницами.

Per-competitor обёртки: `get*GroupPagesProducts` + Zod-схема (`groupUrl`, `maxPages`). Grabo listing — `getGraboListingProducts`: пагинация только по `rel="next"` в `nav.archive-links.pages` (`rel="last"` на сайте врёт). Категории каталога — `parseGraboSitemapCategoryUrls` из `.site-map li.nav900`. Сбор URL карточек — `collectGraboCatalogProductUrls`.

### Group products (диспетчер)

[`group-products/fetchGroupProductsByKonkName`](../../src/modules/browser/group-products/fetchGroupProductsByKonkName.ts) маршрутизирует запрос к нужному конкуренту. Поддерживаются: yumi, yumin, air, sharte, balun, perfect, svbum, dojdevik, partymall. Sharik не поддерживается для group-products.

Возвращает `GroupBrowserProduct[]`: `{ title, url, imageUrl, productId }` и опциональный `artikul`, если листинг его отдал — для создания SKU в `skugrs`. У Yumin артикул берётся из поля `sku` ответа листинга; пустой `sku` в карточку не попадает.

## HTTP

Базовый путь: `/api/browser`. Публичные GET-маршруты (без JWT) — см. [матрицу доступа](../api/access-matrix.md).

Подробные форматы запросов и ответов — в [API документации](../api/browser.md).
