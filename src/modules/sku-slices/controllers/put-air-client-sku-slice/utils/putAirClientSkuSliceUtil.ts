import { readAirProductFromHtml } from "../../../../browser/air/utils/air-product-page-from-html/readAirProductFromHtml.js";
import { readPromUaClientSliceFromHtml } from "../../../../browser/promua/read-promua-client-slice-from-html/readPromUaClientSliceFromHtml.js";
import type { PromUaClientCartOutcome } from "../../../../browser/promua/resolve-promua-client-slice-stock/resolvePromUaClientSliceStock.js";
import { isInvalidSliceStockResult } from "../../../../slices/utils/isInvalidSliceStockResult.js";
import { resolveClientSliceIngestDate } from "../../../../../utils/sliceDate.js";
import { Sku } from "../../../../skus/models/Sku.js";
import { maybeSetSkuArtikulIfEmpty } from "../../../../skus/utils/maybeSetSkuArtikulIfEmpty.js";
import { Skugr } from "../../../../skugrs/models/Skugr.js";
import { AIR_CLIENT_SLICE_KONK } from "../../../constants/airClientSlice.js";
import { urlsMatchForClientIngest } from "../../../utils/urlsMatchForClientIngest.js";
import type { PutAirClientSkuSliceInput } from "../schemas/putAirClientSkuSliceSchema.js";
import { scheduleAfterSkuSliceStockMutation } from "../../../../sku-reporting/utils/scheduleAfterSkuSliceStockMutation.js";
import { isSkuSliceDataKeyFilled } from "../../../utils/isSkuSliceDataKeyFilled.js";
import { getDayPoint, upsertDayPoint } from "../../../utils/skuSliceMonthStore.js";
import { ensureSkuSliceDayMeta } from "../../../utils/skuSliceDayMetaStore.js";
import { isClientSliceIngestKonk } from "../../../../slices/config/clientIngestKonks.js";
import { isClientSlicePageNotFound } from "../../../utils/isClientSlicePageNotFound.js";
import { isPromUaCompanySiteKonk } from "../../../../slices/config/promUaCompanySiteKonks.js";
import { normalizeCompetitorName } from "../../../../slices/config/excludedCompetitors.js";

export type PutAirClientSkuSliceStatus = "saved" | "skipped";

export type PutClientSkuSliceInput = {
  skuId: string;
  konkName: string;
  sourceUrl: string;
  html: string;
  cart?: PromUaClientCartOutcome;
  date?: Date;
  httpStatus?: number;
};

export type PutAirClientSkuSliceResult =
  | {
      ok: true;
      status: PutAirClientSkuSliceStatus;
      date: Date;
      productId: string;
      stock: number;
      price: number;
    }
  | {
      ok: false;
      code:
        | "SKU_NOT_FOUND"
        | "NOT_AIR"
        | "NOT_CLIENT_INGEST"
        | "KONK_MISMATCH"
        | "NOT_SLICED"
        | "URL_MISMATCH"
        | "PARSE_FAILED"
        | "CART_REQUIRED"
        | "NO_PRODUCT_ID"
        | "SLICE_DATE_NOT_ALLOWED";
      message: string;
    };

function parseClientSliceHtml(
  konkName: string,
  html: string,
  cart: PromUaClientCartOutcome | undefined,
):
  | { ok: true; stock: number; price: number; artikul?: string }
  | { ok: false; code: "PARSE_FAILED" | "CART_REQUIRED"; message: string } {
  if (konkName === AIR_CLIENT_SLICE_KONK) {
    const parsed = readAirProductFromHtml(html);
    if (isInvalidSliceStockResult(parsed)) {
      return {
        ok: false,
        code: "PARSE_FAILED",
        message: "HTML did not contain valid stock/price",
      };
    }
    return parsed.artikul
      ? { ok: true, stock: parsed.stock, price: parsed.price, artikul: parsed.artikul }
      : { ok: true, stock: parsed.stock, price: parsed.price };
  }

  if (!isPromUaCompanySiteKonk(konkName)) {
    return {
      ok: false,
      code: "PARSE_FAILED",
      message: "HTML did not contain valid stock/price",
    };
  }

  return readPromUaClientSliceFromHtml({ konkName, html, cart });
}

/**
 * Парсит HTML client-ingest страницы и идемпотентно дозаполняет открытый SkuSliceMonth
 * только если ключ отсутствует или содержит -1.
 */
export async function putClientSkuSliceUtil(
  input: PutClientSkuSliceInput,
  now: Date = new Date(),
): Promise<PutAirClientSkuSliceResult> {
  const requestedKonk = normalizeCompetitorName(input.konkName);
  if (!isClientSliceIngestKonk(requestedKonk)) {
    return {
      ok: false,
      code: "NOT_CLIENT_INGEST",
      message: "Sku competitor is not a client-ingest konk",
    };
  }

  const resolvedDate = resolveClientSliceIngestDate(now, input.date);
  if (!resolvedDate.ok) {
    return {
      ok: false,
      code: resolvedDate.code,
      message: resolvedDate.message,
    };
  }

  const sku = await Sku.findById(input.skuId).select("konkName productId url").lean();

  if (!sku) {
    return {
      ok: false,
      code: "SKU_NOT_FOUND",
      message: "Sku not found",
    };
  }

  const konkName = (sku.konkName ?? "").trim().toLowerCase();
  if (konkName !== requestedKonk) {
    return {
      ok: false,
      code: requestedKonk === AIR_CLIENT_SLICE_KONK ? "NOT_AIR" : "KONK_MISMATCH",
      message:
        requestedKonk === AIR_CLIENT_SLICE_KONK
          ? "Sku competitor is not air"
          : "Sku competitor does not match client ingest konk",
    };
  }

  const productId = (sku.productId ?? "").trim();
  if (!productId) {
    return {
      ok: false,
      code: "NO_PRODUCT_ID",
      message: "Sku has no productId",
    };
  }

  const inSlicedGroup = await Skugr.exists({
    konkName,
    isSliced: true,
    skus: sku._id,
  });
  if (!inSlicedGroup) {
    return {
      ok: false,
      code: "NOT_SLICED",
      message: "Sku is not in any sliced group for this konk",
    };
  }

  if (!urlsMatchForClientIngest(input.sourceUrl, sku.url)) {
    return {
      ok: false,
      code: "URL_MISMATCH",
      message: "sourceUrl does not match Sku.url",
    };
  }

  const parsed = isClientSlicePageNotFound({
    konkName,
    html: input.html,
    httpStatus: input.httpStatus,
  })
    ? { ok: true as const, stock: -1, price: -1 }
    : parseClientSliceHtml(konkName, input.html, input.cart);
  if (!parsed.ok) {
    return parsed;
  }

  await maybeSetSkuArtikulIfEmpty(input.skuId, "artikul" in parsed ? parsed.artikul : undefined);

  const sliceDate = resolvedDate.date;
  const dataItem = { stock: parsed.stock, price: parsed.price };

  await ensureSkuSliceDayMeta(konkName, sliceDate);

  const existing = await getDayPoint(konkName, productId, sliceDate);
  if (isSkuSliceDataKeyFilled(existing)) {
    return {
      ok: true,
      status: "skipped",
      date: sliceDate,
      productId,
      stock: existing!.stock,
      price: existing!.price,
    };
  }

  await upsertDayPoint(konkName, productId, sliceDate, dataItem);

  scheduleAfterSkuSliceStockMutation({
    konkName,
    dayD: sliceDate,
  });

  return {
    ok: true,
    status: "saved",
    date: sliceDate,
    productId,
    stock: dataItem.stock,
    price: dataItem.price,
  };
}

/**
 * Парсит HTML Air-страницы и идемпотентно дозаполняет открытый SkuSliceMonth
 * только если ключ отсутствует или содержит -1.
 */
export async function putAirClientSkuSliceUtil(
  input: PutAirClientSkuSliceInput,
  now: Date = new Date(),
): Promise<PutAirClientSkuSliceResult> {
  return putClientSkuSliceUtil(
    {
      skuId: input.skuId,
      konkName: AIR_CLIENT_SLICE_KONK,
      sourceUrl: input.sourceUrl,
      html: input.html,
      date: input.date,
      httpStatus: input.httpStatus,
    },
    now,
  );
}
