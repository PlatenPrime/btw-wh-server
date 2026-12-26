import { enumerateSliceDates } from "../../slices/utils/enumerateSliceDates.js";
import { readPackFlipPoint, type SeriesDay } from "../../slices/utils/detectPackFlipSpike.js";
import { SkuSliceMonth } from "../models/SkuSliceMonth.js";
import { toSliceMonthDayKey } from "./skuSliceMonthKeys.js";

export type LoadedSliceHistoryPoint = {
  date: Date;
  ymd: string;
  stock: number;
  price: number;
};

function collectDayPoints(
  docs: Array<{ days?: Record<string, unknown> }>,
): Map<string, { stock: number; price: number }> {
  const byDay = new Map<string, { stock: number; price: number }>();
  for (const doc of docs) {
    const days = doc.days ?? {};
    for (const [ymd, raw] of Object.entries(days)) {
      if (raw === null || typeof raw !== "object") continue;
      const item = raw as { stock?: unknown; price?: unknown };
      if (typeof item.stock !== "number" || typeof item.price !== "number") continue;
      byDay.set(ymd, { stock: item.stock, price: item.price });
    }
  }
  return byDay;
}

export function historyPointsToSeries(
  points: Map<string, { stock: number; price: number }>,
): SeriesDay[] {
  if (points.size === 0) return [];
  const keys = [...points.keys()].sort();
  const from = new Date(`${keys[0]}T00:00:00.000Z`);
  const to = new Date(`${keys[keys.length - 1]}T00:00:00.000Z`);
  return enumerateSliceDates(from, to).map((date) => {
    const ymd = toSliceMonthDayKey(date);
    return {
      dateMs: date.getTime(),
      point: readPackFlipPoint(points.get(ymd) ?? null),
    };
  });
}

export async function loadSkuSliceProductHistory(
  konkName: string,
  productId: string,
): Promise<SeriesDay[]> {
  const docs = await SkuSliceMonth.find({ konkName, productId: productId.trim() })
    .select("days")
    .lean<Array<{ days?: Record<string, unknown> }>>();
  return historyPointsToSeries(collectDayPoints(docs));
}

export async function loadKonkSkuSliceHistories(
  konkName: string,
): Promise<Map<string, SeriesDay[]>> {
  const docs = await SkuSliceMonth.find({ konkName })
    .select("productId days")
    .lean<Array<{ productId?: string; days?: Record<string, unknown> }>>();

  const byProduct = new Map<string, Array<{ days?: Record<string, unknown> }>>();
  for (const doc of docs) {
    const productId = (doc.productId ?? "").trim();
    if (!productId) continue;
    const list = byProduct.get(productId) ?? [];
    list.push(doc);
    byProduct.set(productId, list);
  }

  const out = new Map<string, SeriesDay[]>();
  for (const [productId, productDocs] of byProduct) {
    out.set(productId, historyPointsToSeries(collectDayPoints(productDocs)));
  }
  return out;
}
