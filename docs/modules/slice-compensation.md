# Модуль Slice Compensation

## Описание модуля

Модуль `slice-compensation` выполняет **повторный опрос** позиций в сегодняшних точках `SkuSliceMonth`, где первичный скрапинг вернул недостоверные данные. Новые day-meta/month документы при необходимости upsert'ятся точечно — обновляется день `YYYY-MM-DD` у productId.

Домен Analog compensation удалён (2026-11-07).

## Когда позиция считается недостоверной

| Источник          | Критерий                            | Опрос                                                                                                      | Обновление                   |
| ----------------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------- |
| **SkuSliceMonth** | invalid stock/price по правилам SKU | sku-konk: `getSkuStockDataUtil`; group-konk: листинг групп пишет invalid сразу, leftover — страница товара | если ответ не полный `-1/-1` |

Пропускаются: конкуренты вне scrape-set компенсации (`balun2027`, `partymall`, `svbum`, `perfect`, `yumin`, `sharte`), union [`excludedCompetitors`](slices.md) и `compensationExcludedCompetitors`, отсутствующие Sku, неподдерживаемый konk. **Air, Yumi, Balun и Dojdevik исключены из server compensation** (cron 10:30 и ручной POST по этим `konkName` дают пустую очередь). Skip-konk в primary sku-cron тоже не входят. Air в primary cron остаётся: при idle он пишет `-1/-1`, клиент дозаполняет.

## Связи

- **sku-slices** — `SkuSliceMonth` на `sliceDate = toSliceDate(new Date())`.
- **skus** — lookup сущностей и stock-утилиты (которые вызывают **browser**).
- **slices** — exclusions / `-1` семантика / throttle.

## Запись

SKU: upsert дня в `SkuSliceMonth.days.YYYY-MM-DD` — без перезаписи всего month-документа.

## Параллелизм

В cron-tick и ручном запуске sku-konk идут очередью SKU, group-konk — переобходом групп конкурента, где есть invalid productId дня (не только sliced). После листинга тот же fill, что у ночного group-среза, и сразу запись точек invalid SKU с листинга, кроме полного `-1/-1`. После обхода leftover — invalid SKU, у которых точка дня всё ещё недостоверна или отсутствует; они добираются страницей товара и пишутся только если ответ не полный `-1/-1`. Листинг группы ретраится трижды; неоткрывшиеся группы после прогона уходят в Telegram отдельным сообщением (konk, количество, список). Сбой TG не валит компенсацию. Внутри run обход **последовательный**. Пауза sku — jitter следующего item (air дольше дефолта); group listing — `groupSlicePage` между страницами и между группами; leftover product page — паузы sku-среза. Process-wide lock не даёт двум compensation run идти одновременно: если ручной `slice-compensation.run` ещё жив в 10:30, cron-тик skip. По каждой позиции в лог пишется start/done цикла и результат refetch (`stock`, `price`, `updated`).

## Ключевые файлы

- [`cron/startCompensatingSlicesCron.ts`](../../src/modules/slice-compensation/cron/startCompensatingSlicesCron.ts);
- [`utils/runCompensatingSkuSlices.ts`](../../src/modules/slice-compensation/utils/runCompensatingSkuSlices.ts);
- [`utils/runCompensatingSlicesForKonk.ts`](../../src/modules/slice-compensation/utils/runCompensatingSlicesForKonk.ts);
- [`utils/runCompensatingGroupSliceForKonk.ts`](../../src/modules/slice-compensation/utils/runCompensatingGroupSliceForKonk.ts).

## Cron

- **Задача:** refetch для `sliceDate` текущего дня; Telegram-отчёт через `cron/analytics-notifications` с меткой прохода `10:30`.
- Schedule: `0 30 10 * * *` Europe/Kiev. Очередь — invalid / `-1` точки текущего дня. Внеочередной добор — ручной `slice-compensation.run`.

## HTTP

`POST /api/slice-compensation/run` — внеочередная компенсация по `konkName` за сегодняшний `sliceDate` (только SKU). Контракт: [`docs/api/slice-compensation.md`](../api/slice-compensation.md).
