# API модуля browser (скрапинг витрин)

Концепция модуля: [документация модуля](../modules/browser.md).

Прямые запросы остатка и цены по URL страницы товара у конкурента. Без отдельной роли в этом файле: фактический доступ определяется тем, как эндпоинт подключён в общем роутере приложения.

Реализация: общие вещи вроде разбора HTML-сущностей, разрешения относительных ссылок, безопасного разбора JSON и чисел из «грязных» строк лежат в `src/modules/browser/utils` (подпапки по одной задаче с тестами); логика конкретного сайта — в `utils` соответствующего конкурента под модулем `browser`.

## Эндпоинты

### GET `/api/browser/air/stock`

**Запрос:** query `link` — полный URL страницы товара на сайте Air.

**Ответ 200:** `{ message: string, data: { stock: number, price: number } }`.

**Ответ 404:** `{ message: string }` — товар не найден или данные недоступны (в т.ч. внутренняя сентинельная пара `stock: -1`, `price: -1`).

**Ответ 400:** `{ message: string, errors: ... }` — ошибка валидации `link` (Zod).

---

### GET `/api/browser/yumi/stock`

**Запрос:** query `link` — полный URL страницы товара на сайте Yumi.

**Ответ 200:** `{ message: string, data: { stock: number, price: number, title?: string } }`.

**Ответ 404:** `{ message: string }` — товар не найден или данные недоступны (в т.ч. внутренняя сентинельная пара `stock: -1`, `price: -1`).

**Ответ 400:** `{ message: string, errors: ... }` — ошибка валидации `link` (Zod).

---

### GET `/api/browser/yumin/stock`

**Запрос:** query `link` — полный URL страницы товара на сайте с вёрсткой Yumin (совместимой с сохранёнными фикстурами модуля).

**Ответ 200:** `{ message: string, data: { stock: number, price: number, title?: string } }`.

**Ответ 404:** `{ message: string }` — товар не найден или данные недоступны (`stock: -1`, `price: -1`).

**Ответ 400:** `{ message: string, errors: ... }` — ошибка валидации `link` (Zod).

---

### GET `/api/browser/perfect/stock`

**Запрос:** query `link` — полный URL страницы товара на сайте PerfectParty.

**Ответ 200:** `{ message: string, data: { stock: number, price: number, title?: string } }`.

**Ответ 404:** `{ message: string }` — товар не найден или данные недоступны (`stock: -1`, `price: -1`).

**Ответ 400:** `{ message: string, errors: ... }` — ошибка валидации `link` (Zod).

---

### GET `/api/browser/svbum/stock`

**Запрос:** query `link` — полный URL страницы товара на сайте СвятоБум (sviatobum.ua).

**Ответ 200:** `{ message: string, data: { stock: number, price: number, title?: string } }`.

**Ответ 404:** `{ message: string }` — товар не найден или данные недоступны (`stock: -1`, `price: -1`).

**Ответ 400:** `{ message: string, errors: ... }` — ошибка валидации `link` (Zod).

---

### GET `/api/browser/balun/stock`

**Запрос:** query `link` — полный URL страницы товара на сайте balun.com.ua.

**Ответ 200:** `{ message: string, data: { stock: number, price: number, artikul?: string } }`.

**Ответ 404:** `{ message: string }` — товар не найден или данные недоступны (`stock: -1`, `price: -1`). При `PROMUA_IDLE_MODE` сервер к витрине не ходит и сразу отдаёт этот исход.

**Ответ 429:** `{ message: string }` — Prom.ua rate limited.

**Ответ 400:** `{ message: string, errors: ... }` — ошибка валидации `link` (Zod).

---

### GET `/api/browser/dojdevik/stock`

**Запрос:** query `link` — полный URL страницы товара на сайте dojdevik.com.ua.

**Ответ 200:** `{ message: string, data: { stock: number, price: number, title?: string } }`.

**Ответ 404:** `{ message: string }` — товар не найден или данные недоступны (`stock: -1`, `price: -1`). При `PROMUA_IDLE_MODE` сервер к витрине не ходит и сразу отдаёт этот исход.

**Ответ 429:** `{ message: string }` — Prom.ua rate limited.

**Ответ 400:** `{ message: string, errors: ... }` — ошибка валидации `link` (Zod).

---

### GET `/api/browser/partymall/stock`

**Запрос:** query `link` — полный URL страницы товара на сайте partymall.ua.

**Ответ 200:** `{ message: string, data: { stock: number, price: number, title?: string, artikul?: string } }`.

**Ответ 404:** `{ message: string }` — товар не найден или данные недоступны (`stock: -1`, `price: -1`).

**Ответ 400:** `{ message: string, errors: ... }` — ошибка валидации `link` (Zod).

---

### GET `/api/browser/sharik/stock/:artikul`

Остаток и цена по артикулу из bulk `product_rests` (`actualQuantity` + `price`). `nameukr` — из коллекции Art (может быть пустым).

**Запрос:** path `artikul` — артикул товара.

**Ответ 200:** `{ message: string, data: { nameukr: string, price: number, quantity: number } }`.

**Ответ 404:** `{ message: string }` — артикул отсутствует в product_rests.

**Ответ 400:** `{ message: string, errors: ... }` — ошибка валидации.

**Ответ 500:** `{ message: string }` — ошибка загрузки product_rests.
