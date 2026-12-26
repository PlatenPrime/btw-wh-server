import { Sku } from "../../skus/models/Sku.js";
import {
  dateMsToYmd,
  previewPackFlipFromAnchors,
  suggestedAnchorDatesForSegments,
  type PackFlipPlateauSegment,
  type PackFlipPreviewDay,
} from "../../slices/utils/detectPackFlipPlateau.js";
import type { SlicePoint } from "../../slices/utils/detectPackFlipSpike.js";
import { loadSkuSliceProductHistory } from "./loadSkuSliceProductHistory.js";

export type PreviewSkuPackFlipInput = {
  skuId: string;
  dateFrom?: Date;
  dateTo?: Date;
  anchorDates?: string[];
};

export type PreviewSkuPackFlipDay = {
  date: string;
  from: SlicePoint | null;
  to: SlicePoint | null;
  action: PackFlipPreviewDay["action"];
  inWindow: boolean;
};

export type PreviewSkuPackFlipSegment = {
  kind: "inverse" | "ambiguous";
  dateFrom: string;
  dateTo: string;
  factor: number;
  suggestedAnchorDates: string[];
};

export type PreviewSkuPackFlipOk = {
  ok: true;
  skuId: string;
  konkName: string;
  productId: string;
  suggestedAnchorDates: string[];
  confirmedAnchorDates: string[];
  segments: PreviewSkuPackFlipSegment[];
  days: PreviewSkuPackFlipDay[];
};

export type PreviewSkuPackFlipFail = {
  ok: false;
  code: "SKU_NOT_FOUND" | "NO_KONK_NAME" | "NO_PRODUCT_ID";
  message: string;
};

export type PreviewSkuPackFlipResult = PreviewSkuPackFlipOk | PreviewSkuPackFlipFail;

function inWindow(ymd: string, dateFrom?: Date, dateTo?: Date): boolean {
  if (!dateFrom && !dateTo) return true;
  if (dateFrom && ymd < dateFrom.toISOString().slice(0, 10)) return false;
  if (dateTo && ymd > dateTo.toISOString().slice(0, 10)) return false;
  return true;
}

function toSegmentDto(
  historyDateMs: number[],
  segment: PackFlipPlateauSegment,
  suggestedAnchorDates: string[],
): PreviewSkuPackFlipSegment {
  const startMs = historyDateMs[segment.startIndex];
  const endMs = historyDateMs[segment.endIndex];
  return {
    kind: segment.kind,
    dateFrom: startMs !== undefined ? dateMsToYmd(startMs) : "",
    dateTo: endMs !== undefined ? dateMsToYmd(endMs) : "",
    factor: segment.factor,
    suggestedAnchorDates,
  };
}

export async function previewSkuPackFlipUtil(
  input: PreviewSkuPackFlipInput,
): Promise<PreviewSkuPackFlipResult> {
  const sku = await Sku.findById(input.skuId).select("konkName productId").lean();
  if (!sku) {
    return { ok: false, code: "SKU_NOT_FOUND", message: "Sku not found" };
  }

  const konkName = (sku.konkName ?? "").trim().toLowerCase();
  if (!konkName) {
    return { ok: false, code: "NO_KONK_NAME", message: "Sku has no konkName" };
  }

  const productId = (sku.productId ?? "").trim();
  if (!productId) {
    return { ok: false, code: "NO_PRODUCT_ID", message: "Sku has no productId" };
  }

  const series = await loadSkuSliceProductHistory(konkName, productId);
  const preview = previewPackFlipFromAnchors(series, input.anchorDates ?? []);
  const historyDateMs = series.map((day) => day.dateMs);

  return {
    ok: true,
    skuId: input.skuId,
    konkName,
    productId,
    suggestedAnchorDates: preview.suggestedAnchorDates,
    confirmedAnchorDates: preview.confirmedAnchorDates,
    segments: preview.segments.map((segment) =>
      toSegmentDto(historyDateMs, segment, suggestedAnchorDatesForSegments(series, [segment])),
    ),
    days: preview.days.map((day) => {
      const date = dateMsToYmd(day.dateMs);
      return {
        date,
        from: day.from,
        to: day.to,
        action: day.action,
        inWindow: inWindow(date, input.dateFrom, input.dateTo),
      };
    }),
  };
}
