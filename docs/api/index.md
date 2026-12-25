# API Документация

## Общий обзор

API системы управления складом предоставляет RESTful интерфейс для работы со всеми модулями системы. API использует стандартные HTTP методы (GET, POST, PUT, PATCH, DELETE) и возвращает данные в формате JSON.

## Базовые пути

Все API эндпоинты имеют базовый путь `/api`, за которым следует название модуля. **Кто каким методом может пользоваться** — в едином реестре: [Матрица доступа](access-matrix.md).

- [API Variants](variants.md) — `/api/variants` — варианты товаров у конкурентов
- [API Browser](browser.md) — `/api/browser` — остаток и цена по URL страницы товара
- [API Media](media.md) — `/api/media` — публичный proxy JPEG артикулов sharik
- [API Btrade Slices](btrade-slices.md) — `/api/btrade-slices` — срезы Btrade
- [API Auth](auth.md) — `/api/auth` — аутентификация и управление пользователями
- [API Arts](arts.md) — `/api/arts` — артикулы
- [API Boxes](boxes.md) — `/api/boxes` — типы коробок для создания позиций
- [API Asks](asks.md) — `/api/asks` — заявки
- [API Kasks](kasks.md) — `/api/kasks` — запросы доставить к кассе
- [API Blocks](blocks.md) — `/api/blocks` — блоки
- [API Constants](constants.md) — `/api/constants` — именованные константы приложения
- [API Events](events.md) — `/api/events` — журнал действий пользователей (аудит)
- [API Excel Jobs](excel-jobs.md) — `/api/excel-jobs` — постановка, прогресс и скачивание XLSX
- [Excel Jobs для фронтенда](excel-jobs-frontend.md) — UX: подготовка vs download, 410, token
- [API ApiTasks](apitasks.md) — `/api/apitasks` — долгие action-задачи: срезы, sync, пересчёты
- [ApiTasks для фронтенда](apitasks-frontend.md) — UX: 202, poll, cancel, 410
- [API Segs](segs.md) — `/api/segs` — сегменты
- [API Zones](zones.md) — `/api/zones` — зоны
- [API Rows](rows.md) — `/api/rows` — ряды
- [API Pallets](pallets.md) — `/api/pallets` — паллеты
- [API Pallet Groups](pallet-groups.md) — `/api/pallet-groups` — группы паллет
- [API Poses](poses.md) — `/api/poses` — позиции
- [API Defs](defs.md) — `/api/defs` — расчёт дефицитов
- [API Telegram](telegram.md) — `/api/telegram` — ручная отправка сообщений в чаты и пользователю
- [API Dels](dels.md) — `/api/dels` — поставки
- [API Konks](konks.md) — `/api/konks` — конкуренты
- [API Prods](prods.md) — `/api/prods` — производители
- [API Skus](skus.md) — `/api/skus` — товары конкурентов (sku)
- [API Skugrs](skugrs.md) — `/api/skugrs` — группы товаров конкурента
- [API Sku Slices](sku-slices.md) — `/api/sku-slices` — сырые ежедневные срезы остатков и цен
- [API Sku Stock Bands](sku-stock-bands.md) — `/api/sku-stock-bands` — сохранённые диапазоны аномального остатка
- [Фронтенд: диапазоны остатков](../frontend/sku-stock-bands.md) — CRUD диапазонов + discover/batch-correct
- [Фронтенд: правка точки SkuSlice](../frontend/patch-sku-slice.md) — PATCH stock/price за дату, диапазон или массив периодов
- [Фронтенд: scrape срезов группы на сегодня](../frontend/run-skugr-slices-today.md) — POST run-today по Skugr
- [Фронтенд: клиентская компенсация Air/Balun/Dojdevik](../frontend/client-scrape-compensation.md) — pending, расширение, fill, live idle
- [API Slice Compensation](slice-compensation.md) — `/api/slice-compensation` — внеочередной compensating refetch по конкуренту
- [API Grabo Skus](grabo-skus.md) — `/api/grabo-skus` — каталог производителя Grabo: список, карточка, ручной срез; Excel — 410 → excel-jobs
- [API Sku Excel Reports](sku-excel-reports.md) — `/api/sku-excel-reports` — 410, миграция на excel-jobs
- [API Art Excel Reports](art-excel-reports.md) — `/api/art-excel-reports` — 410, миграция на excel-jobs
- [API Sku Sales Reports](sku-sales-reports.md) — `/api/sku-sales-reports` — JSON продажи и агрегаты
- [API Sku Chart Reports](sku-chart-reports.md) — `/api/sku-chart-reports` — JSON для графиков konk vs Btrade
- [API Art Sales Reports](art-sales-reports.md) — `/api/art-sales-reports` — JSON продажи по артикулу Btrade
- [API Art Chart Reports](art-chart-reports.md) — `/api/art-chart-reports` — JSON графиков остатков и продаж артикула
- [Миграция API SKU](sku-api-migration.md) — таблица замены путей после реструктуризации

## Аутентификация

Все защищенные эндпоинты требуют аутентификации через JWT токен. Токен передается в заголовке `Authorization` в формате:

```
Authorization: Bearer <token>
```

Токен получается при успешном входе через эндпоинт `/api/auth/login` и содержит информацию о пользователе и его роли.

Для журнала аудита ([Events](events.md)) актор определяется только из этого JWT: отдельный `userId` в теле/query запросов передавать не нужно.

Публичные маршруты (без JWT): `POST /api/auth/login`, `POST /api/auth/register`, все `GET` под `/api/browser/*`, все `GET` под `/api/media/*` — см. [Матрица доступа](access-matrix.md).

## Роли и права доступа

В коде заданы четыре роли (`RoleType` в `src/constants/roles.ts`) и **иерархия уровней**: PRIME (4) > ADMIN (3) > EDITOR (2) > USER (1). Middleware `checkRoles` после `checkAuth` разрешает доступ, если у пользователя уровень **не ниже** минимального, указанного для маршрута. Например, при требовании «минимум USER» подходят USER, EDITOR, ADMIN и PRIME; при требовании «минимум ADMIN» — ADMIN и PRIME.

- **USER** — просмотр и операции «поля» (заявки, каски, часть складских чтений и т.д. по матрице).
- **EDITOR** — промежуточный уровень: например, операции с паллетами и позициями без полномочий администратора по конкурентным данным.
- **ADMIN** — управление большинством сущностей, справочники конкурентов, срезы, константы, группы паллет (чтение/изменение по матрице).
- **PRIME** — создание пользователей и полное обновление учётных данных, массовые/опасные удаления и upsert-операции там, где в роутере задано `PRIME`.

Отдельные маршруты используют **дополнительные правила** (например, владение ресурсом), а не только роль — это отражено в [Матрице доступа](access-matrix.md).

Точный перечень методов, путей и условий: **[Матрица доступа](access-matrix.md)**. В файлах отдельных модулей ниже — в основном форматы данных; при расхождении с роутером источником истины остаётся код и матрица.

## Стандартные форматы запросов и ответов

### Формат запроса

Запросы с телом (POST, PUT, PATCH) должны иметь заголовок `Content-Type: application/json` и тело в формате JSON.

### Формат успешного ответа

Успешные ответы возвращают статус код 200 (или 201 для создания) и данные в формате JSON:

```json
{
  "message": "Описание операции",
  "data": {/* данные */}
}
```

Или для списков:

```json
{
  "exists": true,
  "message": "Описание операции",
  "data": [/* массив данных */]
}
```

### Формат ошибки

Ошибки возвращают соответствующий HTTP статус код и описание ошибки:

```json
{
  "message": "Описание ошибки",
  "errors": [/* массив ошибок валидации (опционально) */]
}
```

## Коды ошибок

- **400 Bad Request** - ошибка валидации входных данных или некорректный запрос
- **401 Unauthorized** - отсутствует или неверный токен аутентификации
- **403 Forbidden** - недостаточно прав для выполнения операции
- **404 Not Found** - запрашиваемый ресурс не найден
- **409 Conflict** - конфликт данных (например, дублирование уникального значения)
- **500 Internal Server Error** - внутренняя ошибка сервера

## Валидация данных

Все входные данные валидируются с использованием библиотеки Zod. При ошибке валидации возвращается статус 400 с массивом ошибок:

```json
{
  "message": "Validation error",
  "errors": [
    {
      "path": ["fieldName"],
      "message": "Описание ошибки"
    }
  ]
}
```

## Идентификаторы

Все идентификаторы в системе используют формат MongoDB ObjectId (24-символьная шестнадцатеричная строка). Идентификаторы передаются в path параметрах или в теле запроса.

## Пагинация

Эндпоинты, возвращающие списки данных, поддерживают пагинацию через query параметры:

- `page` - номер страницы (начинается с 1)
- `limit` - количество элементов на странице

Ответ содержит информацию о пагинации:

```json
{
  "data": [/* данные */],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 100,
    "totalPages": 10,
    "hasNext": true,
    "hasPrev": false
  }
}
```

## Поиск

Многие эндпоинты поддерживают поиск через query параметр `search`. Поиск выполняется по текстовым полям (названия, артикулы и т.д.).

## Сортировка

Эндпоинты, возвращающие списки данных, могут поддерживать сортировку через query параметры:

- `sortBy` - поле для сортировки
- `sortOrder` - направление сортировки ("asc" или "desc")

## Транзакции

Критичные операции выполняются в рамках MongoDB транзакций для обеспечения целостности данных. Это гарантирует что либо все изменения применяются, либо ни одно не применяется.

## Кэширование данных

Многие модули кэшируют связанные данные (например, данные пользователя в заявках, данные паллеты в позициях) для повышения производительности. Кэшированные данные обновляются при изменении связанных сущностей.

## Документация модулей

Детальная документация по эндпоинтам и форматам данных каждого модуля (по базовым путям). Доступ по ролям — [Матрица доступа](access-matrix.md).

- [API Variants](variants.md)
- [API Browser](browser.md)
- [API Btrade Slices](btrade-slices.md)
- [API Auth](auth.md)
- [API Arts](arts.md)
- [API Boxes](boxes.md)
- [API Asks](asks.md)
- [API Kasks](kasks.md)
- [API Blocks](blocks.md)
- [API Constants](constants.md)
- [API Segs](segs.md)
- [API Zones](zones.md)
- [API Rows](rows.md)
- [API Pallets](pallets.md)
- [API Pallet Groups](pallet-groups.md)
- [API Poses](poses.md)
- [API Defs](defs.md)
- [API Dels](dels.md)
- [API Konks](konks.md)
- [API Prods](prods.md)
- [API Skus](skus.md)
- [API Skugrs](skugrs.md)
- [API Sku Slices](sku-slices.md)
- [API Grabo Skus](grabo-skus.md)
- [API Slice Compensation](slice-compensation.md)

Концептуальная документация модулей (сущности, связи, решения): [../modules/](../modules/) — auth, arts, boxes, asks, kasks, blocks, segs, zones, rows, pallets, [pallet-groups](../modules/pallet-groups.md), poses, defs, dels, konks, prods, skus, skugrs, sku-slices, [grabo-skus](../modules/grabo-skus.md), [browser](../modules/browser.md), [media](../modules/media.md), [btrade-slices](../modules/btrade-slices.md), [slices](../modules/slices.md), [slice-compensation](../modules/slice-compensation.md), variants, constants. Analogs удалены — см. [frontend: analogs-removed](../frontend/analogs-removed.md).
