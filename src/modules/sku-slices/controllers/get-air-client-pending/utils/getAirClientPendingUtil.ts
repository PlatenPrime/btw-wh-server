import type { ISkuSliceDataItem } from "../../../models/skuSliceTypes.js";
import { isInvalidSliceStockResult } from "../../../../slices/utils/isInvalidSliceStockResult.js";
import { resolveSliceRotationInfo } from "../../../../slices/utils/sliceRotation.js";
import { resolveClientSliceIngestDate } from "../../../../../utils/sliceDate.js";
import { AIR_CLIENT_SLICE_KONK } from "../../../constants/airClientSlice.js";
import { loadSlicedSkusForKonk } from "../../../utils/loadSlicedSkusForKonk.js";
import { filterSlicedSkusForRotation } from "../../../utils/filterSlicedSkusForRotation.js";
import { loadDayPointsForProductIds } from "../../../utils/skuSliceMonthStore.js";
import { normalizeCompetitorName } from "../../../../slices/config/excludedCompetitors.js";
import { isClientSliceIngestKonk } from "../../../../slices/config/clientIngestKonks.js";

export type AirClientPendingItem = {
  skuId: string;
  productId: string;
  title: string;
  url: string;
};

export type AirClientPendingRotation = {
  cycleDays: number;
  dayIndex: number;
  dueCount: number;
};

export type AirClientPendingResult = {
  date: Date;
  items: AirClientPendingItem[];
  rotation: AirClientPendingRotation | null;
};

export class ClientSliceDateNotAllowedError extends Error {
  readonly code = "SLICE_DATE_NOT_ALLOWED" as const;

  constructor(message: string) {
    super(message);
    this.name = "ClientSliceDateNotAllowedError";
  }
}

function isPendingSliceItem(item: ISkuSliceDataItem | undefined): boolean {
  if (!item) return true;
  return isInvalidSliceStockResult(item);
}

/**
 * SKU client-ingest konk из sliced-групп без валидной точки открытого среза.
 */
export async function getClientPendingUtil(
  konkName: string,
  now: Date = new Date(),
  requestedDate?: Date,
): Promise<AirClientPendingResult> {
  const normalized = normalizeCompetitorName(konkName);
  if (!isClientSliceIngestKonk(normalized)) {
    throw new Error(`Unsupported client ingest konk: ${konkName}`);
  }

  const resolved = resolveClientSliceIngestDate(now, requestedDate);
  if (!resolved.ok) {
    throw new ClientSliceDateNotAllowedError(resolved.message);
  }
  const sliceDate = resolved.date;
  const allSkus = await loadSlicedSkusForKonk(normalized, "_id productId title url");
  const { skus, rotation } = filterSlicedSkusForRotation(allSkus, sliceDate, normalized);

  const productIds = skus.map((s) => (s.productId ?? "").trim()).filter(Boolean);
  const data = await loadDayPointsForProductIds(normalized, productIds, sliceDate);

  const items: AirClientPendingItem[] = [];

  for (const sku of skus) {
    const productId = (sku.productId ?? "").trim();
    if (!productId) continue;
    const url = (sku.url ?? "").trim();
    if (!url) continue;
    if (!isPendingSliceItem(data[productId])) continue;

    items.push({
      skuId: sku._id.toString(),
      productId,
      title: (sku.title ?? "").trim(),
      url,
    });
  }

  const rotationInfo = rotation ?? resolveSliceRotationInfo(normalized, sliceDate);

  return {
    date: sliceDate,
    items,
    rotation: rotationInfo
      ? {
          cycleDays: rotationInfo.cycleDays,
          dayIndex: rotationInfo.dayIndex,
          dueCount: skus.length,
        }
      : null,
  };
}

/**
 * Air SKU из sliced-групп, у которых в открытом срезе нет записи
 * или stock/price содержат sentinel -1.
 */
export async function getAirClientPendingUtil(
  now: Date = new Date(),
  requestedDate?: Date,
): Promise<AirClientPendingResult> {
  return getClientPendingUtil(AIR_CLIENT_SLICE_KONK, now, requestedDate);
}
