# API коробок (Boxes)

Эндпоинты справочника типов коробок. Чтение доступно роли USER и выше; создание и обновление — EDITOR и выше; удаление — ADMIN и выше.

## Эндпоинты

### GET `/api/boxes`

Постраничный список коробок с поиском. Сортировка по `artikul` по возрастанию.

**Доступ:** checkAuth + checkRoles(USER).

**Запрос:** query — `page` (number, по умолчанию 1), `limit` (1–100, по умолчанию 10), `search` (string, опционально; поиск по `artikul` и `barcodes`).

**Ответ 200:** `{ message: string, data: Array<Box>, pagination: { page, limit, total, totalPages } }`.

**Ошибки:** 400 (невалидные query), 401, 403, 500.

---

### GET `/api/boxes/all`

Полная коллекция коробок без пагинации, поиска и query-параметров. Сортировка по `artikul` по возрастанию.

**Доступ:** checkAuth + checkRoles(USER).

**Запрос:** без тела и query.

**Ответ 200:** `{ message: string, data: Array<Box> }`.

**Ошибки:** 401, 403, 500.

---

### GET `/api/boxes/id/:id`

Получение коробки по id.

**Доступ:** checkAuth + checkRoles(USER).

**Запрос:** path-параметр `id` — MongoDB ObjectId.

**Ответ 200:** `{ message: string, data: Box }`.

**Ошибки:** 400 (невалидный id), 401, 403, 404 (коробка не найдена), 500.

---

### GET `/api/boxes/bar/:barcode`

Точное получение коробки по штрихкоду из массива `barcodes`.

**Доступ:** checkAuth + checkRoles(USER).

**Запрос:** path-параметр `barcode` — непустая строка.

**Ответ 200:** `{ message: string, data: Box }`.

**Ошибки:** 400 (пустой barcode), 401, 403, 404 (коробка не найдена), 500.

---

### GET `/api/boxes/artikul/:artikul`

Все коробки указанного артикула. Если коробок нет, возвращается пустой массив. Сортировка по `artikul`, затем по `_id`.

**Доступ:** checkAuth + checkRoles(USER).

**Запрос:** path-параметр `artikul` — строка формата `XXXX-XXXX`.

**Ответ 200:** `{ message: string, data: Array<Box> }`.

**Ошибки:** 400 (невалидный artikul), 401, 403, 500.

---

### POST `/api/boxes`

Создание коробки. Артикул должен существовать в каталоге Art. Каждый штрихкод должен быть свободен во всей коллекции.

**Доступ:** checkAuth + checkRoles(EDITOR).

**Запрос body:**

- `artikul`: string (обязательно, формат `XXXX-XXXX`)
- `barcodes`: string[] (обязательно, минимум один непустой уникальный штрихкод)
- `quants`: number[] (обязательно, минимум одно уникальное положительное число)

**Ответ 201:** `{ message: string, data: Box }`.

**Ошибки:** 400 (валидация, при наличии — поле `errors`), 401, 403, 404 (артикул не найден), 409 (штрихкод уже занят), 500.

---

### PATCH `/api/boxes/id/:id`

Частичное обновление коробки. В body передаются только поля, которые нужно изменить.

**Доступ:** checkAuth + checkRoles(EDITOR).

**Запрос:** path-параметр `id` — MongoDB ObjectId. Body: `{ artikul?: string, barcodes?: string[], quants?: number[] }`.

**Ответ 200:** `{ message: string, data: Box }`.

**Ошибки:** 400 (валидация), 401, 403, 404 (коробка или артикул не найдены), 409 (штрихкод уже занят), 500.

---

### DELETE `/api/boxes/id/:id`

Удаление коробки по id.

**Доступ:** checkAuth + checkRoles(ADMIN).

**Запрос:** path-параметр `id` — MongoDB ObjectId.

**Ответ 200:** `{ message: string }`.

**Ошибки:** 400 (невалидный id), 401, 403, 404 (коробка не найдена), 500.

## Формат Box

Во всех ответах, где возвращается документ коробки:

- `_id`: string (MongoDB ObjectId)
- `artikul`: string — артикул формата `XXXX-XXXX`
- `barcodes`: string[] — штрихкоды коробки
- `quants`: number[] — возможные количества позиции
- `createdAt`: Date (ISO строка в JSON)
- `updatedAt`: Date (ISO строка в JSON)
