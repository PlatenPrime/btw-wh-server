# BTW Client Scrape (Chrome unpacked)

Одно расширение для клиентского scrape Air, Balun и Dojdevik: компенсация сегодняшних `-1`/missing срезов и refill товарных групп.

Контракт API: `docs/frontend/client-scrape-compensation.md`.

## Установка

1. Скопируй каталог `chrome-extensions/btw-client-scrape` на клиентскую машину.
2. Chrome → `chrome://extensions` → Developer mode → Load unpacked → эта папка.
3. В popup укажи API origin, JWT роли ADMIN/PRIME, konk или `all`.
4. Save → Compensate или Fill. Stop прерывает очередь после текущего шага.

JWT лежит в `chrome.storage.local`. В git токен не клади.

## Поведение

- Компенсация: `GET /api/sku-slices/client/:konk/pending`, first-party карточка, `PUT /api/sku-slices/client/:konk/sku/:skuId`.
- Air PUT шлёт HTML. Prom OOS с presence шлёт HTML без cart. In-stock Prom делает GraphQL add/change/cleanup на origin витрины и шлёт cart outcome.
- Fill: `GET /api/skugrs/client/:konk/pending`. Air — разобранные карточки, Prom — HTML листинга.
- HTTP 429: пауза 15–30 мин и повтор того же SKU/страницы, очередь не abortится.
- `all` гоняет air, затем balun, затем dojdevik последовательно.
