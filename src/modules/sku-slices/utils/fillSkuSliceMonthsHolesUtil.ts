import type { AnyBulkWriteOperation } from "mongoose";
import { throwIfAborted } from "../../apitasks/kinds/apiTaskRunTypes.js";
import { sliceDatePlusDays } from "../../sku-reporting/utils/coalesceSkuSliceItemsForReporting.js";
import { materializeSkuSliceSalesDateRange } from "../../sku-reporting/utils/materializeSkuSliceSalesUtil.js";
import { toSliceDate } from "../../../utils/sliceDate.js";
import { SkuSliceMonth, type ISkuSliceMonth } from "../models/SkuSliceMonth.js";
import {
  collectSkuSliceMonthHoleFills,
  mergeSkuSliceMonthDays,
  type SkuSliceHoleFill,
  type SkuSliceHoleFillWriteWindow,
} from "./fillSkuSliceMonthHoles.js";
import { toSliceMonthDate } from "./skuSliceMonthKeys.js";
import { isInactiveCompetitor } from "../../slices/config/inactiveCompetitors.js";

export const FILL_SKU_SLICE_MONTH_HOLES_BATCH_SIZE = 200;

export type FillSkuSliceMonthsHolesBatchProgress = {
  konkName: string;
  batchIndex: number;
  batchTotal: number;
  productCount: number;
  batchFixedDays: number;
  batchFixedMonths: number;
  totalFixedDays: number;
  totalFixedMonths: number;
};

export type FillSkuSliceMonthsHolesInput = {
  apply: boolean;
  dateFrom?: Date;
  dateTo?: Date;
  konkName?: string;
  batchSize?: number;
  onBatch?: (info: FillSkuSliceMonthsHolesBatchProgress) => void;
  onProgress?: (done: number, total: number, message?: string) => void;
  signal?: AbortSignal;
};

export type FillSkuSliceMonthsHolesResult = {
  apply: boolean;
  dateFrom?: string;
  dateTo?: string;
  konkName?: string;
  konkCount: number;
  scannedProducts: number;
  fixedDays: number;
  fixedMonths: number;
};

type MonthDocLean = {
  productId: string;
  month: Date;
  days?: Record<string, unknown>;
};

function chunkIds(ids: string[], size: number): string[][] {
  const out: string[][] = [];
  for (let i = 0; i < ids.length; i += size) {
    out.push(ids.slice(i, i + size));
  }
  return out;
}

function toWriteWindow(dateFrom?: Date, dateTo?: Date): SkuSliceHoleFillWriteWindow | undefined {
  if (!dateFrom && !dateTo) return undefined;
  if (!dateFrom || !dateTo) {
    throw new Error("dateFrom and dateTo must be provided together");
  }
  return { from: toSliceDate(dateFrom), to: toSliceDate(dateTo) };
}

function fillDayDate(dayKey: string): Date {
  return new Date(`${dayKey}T00:00:00.000Z`);
}

function buildHoleFillOps(
  konkName: string,
  productId: string,
  fills: SkuSliceHoleFill[],
): AnyBulkWriteOperation<ISkuSliceMonth>[] {
  const byMonth = new Map<number, SkuSliceHoleFill[]>();
  for (const fill of fills) {
    const month = toSliceMonthDate(fillDayDate(fill.dayKey));
    const t = month.getTime();
    const list = byMonth.get(t) ?? [];
    list.push(fill);
    byMonth.set(t, list);
  }

  const ops: AnyBulkWriteOperation<ISkuSliceMonth>[] = [];
  for (const [monthTime, monthFills] of byMonth) {
    const $set: Record<string, { stock: number; price: number }> = {};
    for (const fill of monthFills) {
      $set[`days.${fill.dayKey}`] = { stock: fill.stock, price: fill.price };
    }
    ops.push({
      updateOne: {
        filter: { konkName, productId, month: new Date(monthTime) },
        update: {
          $set,
          $setOnInsert: { konkName, productId, month: new Date(monthTime) },
        },
        upsert: true,
      },
    });
  }
  return ops;
}

async function listKonkNames(konkName?: string): Promise<string[]> {
  if (konkName) {
    return isInactiveCompetitor(konkName) ? [] : [konkName];
  }
  const raw = await SkuSliceMonth.distinct("konkName");
  return raw
    .filter((k): k is string => typeof k === "string" && k.trim().length > 0)
    .map((k) => k.trim())
    .filter((k) => !isInactiveCompetitor(k))
    .sort();
}

async function listProductIds(konkName: string): Promise<string[]> {
  const raw = await SkuSliceMonth.distinct("productId", { konkName });
  return raw
    .filter((id): id is string => typeof id === "string" && id.trim().length > 0)
    .map((id) => id.trim())
    .sort();
}

function groupDocsByProduct(docs: MonthDocLean[]): Map<string, MonthDocLean[]> {
  const map = new Map<string, MonthDocLean[]>();
  for (const doc of docs) {
    const pid = (doc.productId ?? "").trim();
    if (!pid) continue;
    const list = map.get(pid) ?? [];
    list.push(doc);
    map.set(pid, list);
  }
  return map;
}

async function rematerializeFilledRange(
  konkName: string,
  minDay: Date,
  maxDay: Date,
): Promise<void> {
  await materializeSkuSliceSalesDateRange({
    konkName,
    fromDate: minDay,
    toDate: sliceDatePlusDays(maxDay, 1),
    apply: true,
  });
}

/**
 * Батчами закрывает внутренние дырки sku_slice_months.
 * Якоря ищутся по всей истории SKU; запись ограничена write-window, если он задан.
 */
export async function fillSkuSliceMonthsHolesUtil(
  input: FillSkuSliceMonthsHolesInput,
): Promise<FillSkuSliceMonthsHolesResult> {
  const writeWindow = toWriteWindow(input.dateFrom, input.dateTo);
  const batchSize = input.batchSize ?? FILL_SKU_SLICE_MONTH_HOLES_BATCH_SIZE;
  const konkNames = await listKonkNames(input.konkName);

  const jobs: Array<{ konkName: string; productIds: string[] }> = [];
  for (const konkName of konkNames) {
    throwIfAborted(input.signal);
    const productIds = await listProductIds(konkName);
    for (const chunk of chunkIds(productIds, batchSize)) {
      jobs.push({ konkName, productIds: chunk });
    }
  }

  let totalFixedDays = 0;
  let totalFixedMonths = 0;
  let scannedProducts = 0;
  const batchTotal = jobs.length;

  let currentKonk: string | null = null;
  let konkMinDay: Date | null = null;
  let konkMaxDay: Date | null = null;

  const flushKonkRollup = async (): Promise<void> => {
    if (!input.apply || !currentKonk || !konkMinDay || !konkMaxDay) return;
    await rematerializeFilledRange(currentKonk, konkMinDay, konkMaxDay);
  };

  for (let jobIndex = 0; jobIndex < jobs.length; jobIndex += 1) {
    throwIfAborted(input.signal);
    const job = jobs[jobIndex]!;
    if (currentKonk !== null && currentKonk !== job.konkName) {
      await flushKonkRollup();
      konkMinDay = null;
      konkMaxDay = null;
    }
    currentKonk = job.konkName;

    const docs = (await SkuSliceMonth.find({
      konkName: job.konkName,
      productId: { $in: job.productIds },
    })
      .select("productId month days")
      .lean()
      .exec()) as MonthDocLean[];

    const byProduct = groupDocsByProduct(docs);
    const ops: AnyBulkWriteOperation<ISkuSliceMonth>[] = [];
    let batchFixedDays = 0;
    let batchFixedMonths = 0;

    for (const productId of job.productIds) {
      scannedProducts += 1;
      const fills = collectSkuSliceMonthHoleFills(
        mergeSkuSliceMonthDays(byProduct.get(productId) ?? []),
        writeWindow,
      );
      if (fills.length === 0) continue;

      batchFixedDays += fills.length;
      const months = new Set(fills.map((f) => toSliceMonthDate(fillDayDate(f.dayKey)).getTime()));
      batchFixedMonths += months.size;

      for (const fill of fills) {
        const day = fillDayDate(fill.dayKey);
        if (!konkMinDay || day.getTime() < konkMinDay.getTime()) konkMinDay = day;
        if (!konkMaxDay || day.getTime() > konkMaxDay.getTime()) konkMaxDay = day;
      }

      ops.push(...buildHoleFillOps(job.konkName, productId, fills));
    }

    if (input.apply && ops.length > 0) {
      await SkuSliceMonth.bulkWrite(ops, { ordered: false });
    }

    totalFixedDays += batchFixedDays;
    totalFixedMonths += batchFixedMonths;

    const progress: FillSkuSliceMonthsHolesBatchProgress = {
      konkName: job.konkName,
      batchIndex: jobIndex + 1,
      batchTotal,
      productCount: job.productIds.length,
      batchFixedDays,
      batchFixedMonths,
      totalFixedDays,
      totalFixedMonths,
    };
    input.onBatch?.(progress);
    input.onProgress?.(
      jobIndex + 1,
      Math.max(batchTotal, 1),
      `${job.konkName} batch ${jobIndex + 1}/${batchTotal} days=${totalFixedDays} months=${totalFixedMonths}`,
    );
  }

  await flushKonkRollup();

  return {
    apply: input.apply,
    ...(writeWindow
      ? {
          dateFrom: writeWindow.from.toISOString().slice(0, 10),
          dateTo: writeWindow.to.toISOString().slice(0, 10),
        }
      : {}),
    ...(input.konkName ? { konkName: input.konkName } : {}),
    konkCount: konkNames.length,
    scannedProducts,
    fixedDays: totalFixedDays,
    fixedMonths: totalFixedMonths,
  };
}
