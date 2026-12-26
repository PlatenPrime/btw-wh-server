# ApiTasks для фронтенда

## Поток

1. Кнопка действия вызывает `POST /api/apitasks` с `{ kind, params }` — без ожидания окончания работы.
2. Ответ **202** с `taskId` и `pollIntervalMs`.
3. Редирект/ссылка на страницу списка задач или детали задачи.
4. Поллинг `GET /api/apitasks/:id` (или список) пока статус не финальный: `completed` | `failed` | `cancelled` | `expired`.
5. На детали показать `progress`, `phase`, `message`, `params`; при `completed` — `result`; при `failed` — `error`.
6. Кнопка «Отменить» — `DELETE /api/apitasks/:id` только для `queued`/`running`.
7. Retry failed-задачи — снова `POST /api/apitasks` с тем же `kind` и `params` из GET/list, не с пустым объектом.

## 410 на старых URL

Любой клик по старому action-URL (run-today, compensating run, fill-skus, grabo sync, update-all, recalc, populate, batch delete) получает 410 с `kind`. Фронт подставляет этот `kind` в `POST /api/apitasks` и переносит path/body в `params` по таблице в [apitasks.md](apitasks.md).

## Stock-band batch-correct

После чекбоксов на карточке диапазона: `POST /api/sku-slices/stock-bands/:bandId/batch-correct` (или `POST /api/apitasks` с kind `sku-slices.stock-band.batch-correct`). Поллинг как обычно. На `completed` разобрать `result.patched` / `result.skipped`. Гайд: [sku-stock-bands](../frontend/sku-stock-bands.md).

## Sku-slice fill-holes

Внепланово закрыть дырки months за период и пересчитать `isInvalid`: `POST /api/sku-slices/fill-holes/run` (или `POST /api/apitasks` с kind `sku-slices.fill-holes.run`). Body: `dateFrom`, `dateTo`, optional `konkName`. Ответ **202**, поллинг как обычно. На `completed` разобрать `result.fixedDays` / `result.fixedMonths` / `result.invalidUpdated`. Один активный прогон на тот же konk+даты → 409.

## Sku-slice patch-by-date

Ручная правка stock/price: `PATCH /api/sku-slices/sku/:skuId` (или `POST /api/apitasks` с kind `sku-slices.patch-by-date` и тем же params). Ответ **202**, поллинг как обычно. На `completed` разобрать `result` (day / range / periods shape — бывший sync `data`). Один активный patch на `skuId` → 409 при дубле. Cancel через `DELETE /api/apitasks/:id`.

## Sku-slice pack-flip correct

Список аномалий: `GET /api/sku-slices/pack-flips?konkName=&dateFrom=&dateTo=`. Preview одного SKU: `GET /api/sku-slices/sku/:skuId/pack-flips` (optional `anchorDates`, optional окно UI). После подтверждения якорей: `POST /api/sku-slices/sku/:skuId/correct-pack-flip` с `{ anchorDates }` (или `POST /api/apitasks` с kind `sku-slices.pack-flip.correct`). Ответ **202**, поллинг как обычно. На `completed` разобрать `result.patches` / `result.applied`. Один активный pack-flip correct на `skuId` → 409 при дубле того же kind. Cancel через `DELETE /api/apitasks/:id`.

## Что не переводить на ApiTasks

Live GET stock, browser stock, charts/sales JSON, обычный CRUD диапазонов (`/api/sku-stock-bands`), set-pallets/unlink, быстрые reset/updateMany one-shot.

## Excel отдельно

XLSX — модуль excel-jobs, не apitasks.
