import * as cheerio from "cheerio";
import { fetchPageHtml } from "../../browser/utils/fetchPageHtml.js";
import { extractPartymallPackCount } from "../../browser/partymall/utils/partymall-pack-count/extractPartymallPackCount.js";
import { toMoney } from "../../browser/utils/to-money/toMoney.js";
import { delay } from "../../../utils/delay.js";
import { toSliceDate } from "../../../utils/sliceDate.js";
import { Sku } from "../../skus/models/Sku.js";
import { SkuSliceMonth } from "../models/SkuSliceMonth.js";
import { getGroupSlicePageDelayMs } from "../../slices/utils/competitorScrapeThrottle.js";
import { materializeSkuSliceSalesDateRange } from "../../sku-reporting/utils/materializeSkuSliceSalesUtil.js";
import { isValidSliceMetricValue } from "../../slices/utils/isInvalidSliceStockResult.js";

const PARTYMALL = "partymall";

export type RescalePartymallSlicePacksOptions = {
  apply: boolean;
  from?: Date;
  until?: Date;
  fetchHtml?: (url: string) => Promise<string>;
  delayMs?: () => number;
  now?: Date;
  onSku?: (info: {
    index: number;
    total: number;
    productId: string;
    pack: number | null;
    patchedDays: number;
    skippedDays: number;
  }) => void;
};

export type RescalePartymallSlicePacksResult = {
  apply: boolean;
  skuCount: number;
  fetched: number;
  skippedNoPack: number;
  skippedFetch: number;
  skippedNoHistory: number;
  patchedDays: number;
  skippedDays: number;
  patchedMonths: number;
  fromDay: string | null;
  toDay: string | null;
};

function dayKeyInRange(dayKey: string, from?: Date, until?: Date): boolean {
  if (from && dayKey < from.toISOString().slice(0, 10)) {
    return false;
  }
  if (until && dayKey > until.toISOString().slice(0, 10)) {
    return false;
  }
  return true;
}

/** Вчерашний ключ дня среза по киевскому календарю. */
export function previousSliceDayKey(now: Date): string {
  const today = toSliceDate(now);
  const yesterday = new Date(today);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  return yesterday.toISOString().slice(0, 10);
}

async function loadPartymallProductIdsWithSliceOnOrBefore(
  cutoffDayKey: string,
): Promise<Set<string>> {
  const months = (await SkuSliceMonth.find({ konkName: PARTYMALL })
    .select("productId days")
    .lean()) as Array<{ productId?: string; days?: Record<string, unknown> }>;
  const productIds = new Set<string>();
  for (const month of months) {
    const productId = (month.productId ?? "").trim();
    if (!productId) {
      continue;
    }
    for (const dayKey of Object.keys(month.days ?? {})) {
      if (dayKey <= cutoffDayKey) {
        productIds.add(productId);
        break;
      }
    }
  }
  return productIds;
}

function rescalePoint(
  stock: number,
  price: number,
  pack: number,
): { stock: number; price: number } | null {
  if (!Number.isInteger(stock) || stock % pack !== 0) {
    return null;
  }
  return {
    stock: stock / pack,
    price: toMoney(price * pack),
  };
}

/**
 * Пересчёт истории partymall из штук в пачки: pack с страницы товара,
 * stock /= pack, price *= pack. Pack нет или 1 — SKU не трогаем.
 * Обходятся только SKU с точкой среза не позже вчерашнего дня.
 */
export async function rescalePartymallSlicePacksUtil(
  options: RescalePartymallSlicePacksOptions,
): Promise<RescalePartymallSlicePacksResult> {
  const fetchHtml =
    options.fetchHtml ?? ((url: string) => fetchPageHtml(url, { konkName: PARTYMALL }));
  const delayMs = options.delayMs ?? (() => getGroupSlicePageDelayMs(PARTYMALL));
  const cutoffDayKey = previousSliceDayKey(options.now ?? new Date());
  const eligibleProductIds = await loadPartymallProductIdsWithSliceOnOrBefore(cutoffDayKey);

  const allSkus = (await Sku.find({ konkName: PARTYMALL })
    .select("productId url")
    .lean()) as Array<{
    productId?: string;
    url?: string;
  }>;
  const skus = allSkus.filter((sku) => eligibleProductIds.has((sku.productId ?? "").trim()));

  const result: RescalePartymallSlicePacksResult = {
    apply: options.apply,
    skuCount: skus.length,
    fetched: 0,
    skippedNoPack: 0,
    skippedFetch: 0,
    skippedNoHistory: allSkus.length - skus.length,
    patchedDays: 0,
    skippedDays: 0,
    patchedMonths: 0,
    fromDay: null,
    toDay: null,
  };

  for (let i = 0; i < skus.length; i++) {
    const sku = skus[i]!;
    const productId = (sku.productId ?? "").trim();
    const url = (sku.url ?? "").trim();
    let pack: number | null = null;
    let patchedDays = 0;
    let skippedDays = 0;

    let fetchedOk = false;
    if (!productId || !url) {
      result.skippedFetch += 1;
    } else {
      try {
        const html = await fetchHtml(url);
        result.fetched += 1;
        fetchedOk = true;
        pack = extractPartymallPackCount(cheerio.load(html));
      } catch {
        result.skippedFetch += 1;
      }
    }

    if (fetchedOk && (pack === null || pack <= 1)) {
      result.skippedNoPack += 1;
    } else if (fetchedOk && pack !== null && pack > 1) {
      const months = await SkuSliceMonth.find({ konkName: PARTYMALL, productId }).exec();
      for (const monthDoc of months) {
        const days = monthDoc.days ?? {};
        let monthChanged = false;
        for (const [dayKey, raw] of Object.entries(days)) {
          if (!dayKeyInRange(dayKey, options.from, options.until)) {
            continue;
          }
          const stock = raw?.stock;
          const price = raw?.price;
          if (!isValidSliceMetricValue(stock) || !isValidSliceMetricValue(price)) {
            skippedDays += 1;
            continue;
          }
          const next = rescalePoint(stock, price, pack);
          if (!next) {
            skippedDays += 1;
            continue;
          }
          patchedDays += 1;
          monthChanged = true;
          if (result.fromDay === null || dayKey < result.fromDay) {
            result.fromDay = dayKey;
          }
          if (result.toDay === null || dayKey > result.toDay) {
            result.toDay = dayKey;
          }
          if (options.apply) {
            monthDoc.set(`days.${dayKey}`, next);
          }
        }
        if (monthChanged) {
          result.patchedMonths += 1;
          if (options.apply) {
            monthDoc.markModified("days");
            await monthDoc.save();
          }
        }
      }
    }

    result.patchedDays += patchedDays;
    result.skippedDays += skippedDays;
    options.onSku?.({
      index: i + 1,
      total: skus.length,
      productId,
      pack,
      patchedDays,
      skippedDays,
    });

    if (i < skus.length - 1) {
      const ms = delayMs();
      if (ms > 0) {
        await delay(ms);
      }
    }
  }

  if (options.apply && result.fromDay && result.toDay) {
    await materializeSkuSliceSalesDateRange({
      konkName: PARTYMALL,
      fromDate: new Date(`${result.fromDay}T00:00:00.000Z`),
      toDate: new Date(`${result.toDay}T00:00:00.000Z`),
      apply: true,
    });
  }

  return result;
}
