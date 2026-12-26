import { toSliceDate } from "../../../utils/sliceDate.js";
import { enumerateReportingDates } from "../../sku-reporting/utils/skugrReporting.js";
import type { ISkuSliceDataItem } from "../models/skuSliceTypes.js";
import { isSkuSliceDataKeyFilled } from "./isSkuSliceDataKeyFilled.js";

const DAY_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export type SkuSliceHoleFill = {
  dayKey: string;
  stock: number;
  price: number;
};

export type SkuSliceHoleFillWriteWindow = {
  from: Date;
  to: Date;
};

function ymdToUtcDate(ymd: string): Date {
  return new Date(`${ymd}T00:00:00.000Z`);
}

function readFilledPoint(raw: unknown): ISkuSliceDataItem | null {
  if (!isSkuSliceDataKeyFilled(raw)) return null;
  const item = raw as ISkuSliceDataItem;
  return { stock: item.stock, price: item.price };
}

/**
 * Склеивает `days` месячных документов одного SKU. Битые ключи отбрасываются.
 */
export function mergeSkuSliceMonthDays(
  docs: Array<{ days?: Record<string, unknown> | null }>,
): Record<string, unknown> {
  const merged: Record<string, unknown> = {};
  for (const doc of docs) {
    const days = doc.days;
    if (!days || typeof days !== "object") continue;
    for (const [key, value] of Object.entries(days)) {
      if (!DAY_KEY_RE.test(key)) continue;
      merged[key] = value;
    }
  }
  return merged;
}

function isDayInWriteWindow(
  dayKey: string,
  window: SkuSliceHoleFillWriteWindow | undefined,
): boolean {
  if (!window) return true;
  const t = ymdToUtcDate(dayKey).getTime();
  return t >= toSliceDate(window.from).getTime() && t <= toSliceDate(window.to).getTime();
}

/**
 * Внутренние дырки таймлайна SKU: missing / -1 / частичный -1,
 * только если слева и справа от contiguous run есть filled-точки.
 * Каждый плохой день копирует целиком `{stock, price}` левого якоря.
 */
export function collectSkuSliceMonthHoleFills(
  days: Record<string, unknown>,
  writeWindow?: SkuSliceHoleFillWriteWindow,
): SkuSliceHoleFill[] {
  const keys = Object.keys(days)
    .filter((key) => DAY_KEY_RE.test(key))
    .sort();
  if (keys.length === 0) return [];

  const timeline = enumerateReportingDates(
    ymdToUtcDate(keys[0]!),
    ymdToUtcDate(keys[keys.length - 1]!),
  ).map((d) => d.toISOString().slice(0, 10));

  const fills: SkuSliceHoleFill[] = [];
  let i = 0;
  while (i < timeline.length) {
    const dayKey = timeline[i]!;
    if (readFilledPoint(days[dayKey])) {
      i += 1;
      continue;
    }

    const runStart = i;
    while (i < timeline.length && !readFilledPoint(days[timeline[i]!])) {
      i += 1;
    }
    const left = runStart > 0 ? readFilledPoint(days[timeline[runStart - 1]!]) : null;
    const right = i < timeline.length ? readFilledPoint(days[timeline[i]!]) : null;
    if (!left || !right) continue;

    for (let j = runStart; j < i; j += 1) {
      const fillKey = timeline[j]!;
      if (!isDayInWriteWindow(fillKey, writeWindow)) continue;
      fills.push({ dayKey: fillKey, stock: left.stock, price: left.price });
    }
  }

  return fills;
}

/**
 * Окно крона isInvalid: первый день предыдущего месяца .. сегодняшний ключ среза.
 */
export function resolveSkuSliceHoleFillCronWindow(referenceDate: Date): {
  dateFrom: Date;
  dateTo: Date;
} {
  const dateTo = toSliceDate(referenceDate);
  const currentMonth = new Date(Date.UTC(dateTo.getUTCFullYear(), dateTo.getUTCMonth(), 1));
  const dateFrom = new Date(
    Date.UTC(currentMonth.getUTCFullYear(), currentMonth.getUTCMonth() - 1, 1),
  );
  return { dateFrom, dateTo };
}
