# Фронтенд: клиентская компенсация Air + Balun + Dojdevik

Одна страница для дозаполнения сегодняшних missing/`-1` срезов трёх konk. Сама страница витрины не открывает: scrape делает unpacked-расширение `chrome-extensions/btw-client-scrape` в Chrome оператора.

Старые Air-алиасы `/api/sku-slices/client/air/*` остаются. Для новой страницы использовать generic `/api/sku-slices/client/:konkName/*`.

## Что показать

- Три очереди: `GET /api/sku-slices/client/air/pending`, `.../balun/pending`, `.../dojdevik/pending`.
- Для каждой: `data.items.length`, дата среза `data.date`, `rotation`.
- Кнопки Start / Stop. Start не скрапит в SPA: проверяет, что расширение установлено, и передаёт ему JWT + API origin + выбранный konk или `all`.
- Прогресс: текущий konk, индекс SKU, `saved` / `skipped`, parse fail, пауза 429.
- Ошибки `CART_REQUIRED` / `PARSE_FAILED` — строка в логе, очередь не abortить целиком, кроме 401/403.

Если расширения нет — текст, что нужен unpacked Chrome extension на машине оператора. SPA HTML карточек не собирает.

## Контракт срезов

Pending item: `{ skuId, productId, title, url }`.

PUT body:

- Air: `{ sourceUrl, html }`
- Prom OOS: `{ sourceUrl, html }`
- Prom in-stock: `{ sourceUrl, html, cart: { quantity, graphqlPrice } }`

`sourceUrl` = `Sku.url`. Ответ PUT: `{ status, date, productId, stock, price }`.

In-stock Prom без `cart` — 422 `CART_REQUIRED`. Сервер остаток не выдумывает.

## Fill групп

Та же машина, режим Fill:

- `GET /api/skugrs/client/:konkName/pending`
- Air: `POST .../fill-page` с разобранными карточками
- Balun/Dojdevik: `POST .../fill-page` с HTML листинга; следующая страница — `/page_N`

Серверный `fill-skus` для idle konk отвечает задачей с `CLIENT_INGEST_REQUIRED`.

## Live stock

`GET /api/skus/id/:id/stock` и browser stock для air/balun/dojdevik при idle не ходят на сайт: сервер отдаёт `-1/-1` → 404. Карточка SKU не должна обещать live refetch с Railway.

## Ограничения UI

- Ночной прогон требует включённую машину с Chrome.
- 429 на витрине — пауза расширения 15–30 мин и повтор того же SKU, не стоп ночи.
- Домашний IP тоже могут ограничить на полном каталоге.

Роль: ADMIN.
