import {
  decidePackFlipPatchesForSeries,
  type SeriesDay,
  type SlicePoint,
} from "../../slices/utils/detectPackFlipSpike.js";
import {
  dateMsToYmd,
  detectPackFlipPlateauSegments,
  suggestedAnchorDatesForSegments,
  type PackFlipPlateauSegment,
} from "../../slices/utils/detectPackFlipPlateau.js";
import { loadKonkSkuSliceHistories } from "./loadSkuSliceProductHistory.js";
import {
  loadSkuMetaByProductId,
  toUtcYmd,
  type PackFlipFinding,
  type SkuMeta,
} from "./reviewPackFlipsUtil.js";

export type PackFlipPlateauFinding = PackFlipFinding & {
  segmentDateFrom: string;
  segmentDateTo: string;
  suggestedAnchorDates: string[];
};

export type PackFlipPlateauReviewResult = {
  konkName: string;
  dates: string[];
  patched: PackFlipPlateauFinding[];
  priceOnly: PackFlipFinding[];
  ambiguous: PackFlipPlateauFinding[];
};

export type ReviewPackFlipPlateausInput = {
  dates: Date[];
  konkName: string;
};

function ymdInRange(ymd: string, fromYmd: string, toYmd: string): boolean {
  return ymd >= fromYmd && ymd <= toYmd;
}

function neighborDateForSegment(series: SeriesDay[], segment: PackFlipPlateauSegment): string {
  if (segment.leftAnchorIndex !== null) {
    const day = series[segment.leftAnchorIndex];
    if (day) return dateMsToYmd(day.dateMs);
  }
  if (segment.rightAnchorIndex !== null) {
    const day = series[segment.rightAnchorIndex];
    if (day) return dateMsToYmd(day.dateMs);
  }
  return "";
}

function toPlateauFinding(
  productId: string,
  meta: SkuMeta | undefined,
  series: SeriesDay[],
  segment: PackFlipPlateauSegment,
  dayIndex: number,
  from: SlicePoint,
  patched?: SlicePoint,
): PackFlipPlateauFinding {
  const start = series[segment.startIndex];
  const end = series[segment.endIndex];
  const day = series[dayIndex];
  return {
    productId,
    skuId: meta?.skuId ?? "",
    title: meta?.title ?? "",
    url: meta?.url ?? "",
    imageUrl: meta?.imageUrl ?? "",
    kind: segment.kind,
    date: day ? dateMsToYmd(day.dateMs) : "",
    neighborDate: neighborDateForSegment(series, segment),
    factor: segment.factor,
    from,
    ...(patched ? { patched } : {}),
    segmentDateFrom: start ? dateMsToYmd(start.dateMs) : "",
    segmentDateTo: end ? dateMsToYmd(end.dateMs) : "",
    suggestedAnchorDates: suggestedAnchorDatesForSegments(series, [segment]),
  };
}

function collectPlateauFindings(
  productId: string,
  meta: SkuMeta | undefined,
  series: SeriesDay[],
  fromYmd: string,
  toYmd: string,
): { patched: PackFlipPlateauFinding[]; ambiguous: PackFlipPlateauFinding[] } {
  const patched: PackFlipPlateauFinding[] = [];
  const ambiguous: PackFlipPlateauFinding[] = [];
  const segments = detectPackFlipPlateauSegments(series);

  for (const segment of segments) {
    if (segment.kind === "inverse") {
      for (const day of segment.days) {
        const ymd = series[day.index] ? dateMsToYmd(series[day.index]!.dateMs) : "";
        if (!ymdInRange(ymd, fromYmd, toYmd)) continue;
        patched.push(
          toPlateauFinding(productId, meta, series, segment, day.index, day.from, day.patched),
        );
      }
      continue;
    }

    for (let index = segment.startIndex; index <= segment.endIndex; index++) {
      const point = series[index]?.point;
      if (!point) continue;
      const ymd = dateMsToYmd(series[index]!.dateMs);
      if (!ymdInRange(ymd, fromYmd, toYmd)) continue;
      ambiguous.push(toPlateauFinding(productId, meta, series, segment, index, point));
    }
  }

  return { patched, ambiguous };
}

function collectPriceOnlyFindings(
  productId: string,
  meta: SkuMeta | undefined,
  windowSeries: SeriesDay[],
  patchedDates: Set<string>,
): PackFlipFinding[] {
  const findings: PackFlipFinding[] = [];
  const decisions = decidePackFlipPatchesForSeries(windowSeries);
  for (const decision of decisions) {
    if (decision.kind !== "price-only") continue;
    const date = windowSeries[decision.index];
    const neighbor = windowSeries[decision.neighborIndex];
    const ymd = date ? dateMsToYmd(date.dateMs) : "";
    if (patchedDates.has(`${productId}:${ymd}`)) continue;
    findings.push({
      productId,
      skuId: meta?.skuId ?? "",
      title: meta?.title ?? "",
      url: meta?.url ?? "",
      imageUrl: meta?.imageUrl ?? "",
      kind: "price-only",
      date: ymd,
      neighborDate: neighbor ? dateMsToYmd(neighbor.dateMs) : "",
      factor: decision.factor,
      from: decision.from,
    });
  }
  return findings;
}

function windowSeriesForDates(series: SeriesDay[], dates: Date[]): SeriesDay[] {
  const byMs = new Map(series.map((day) => [day.dateMs, day]));
  return dates.map((date) => {
    const existing = byMs.get(date.getTime());
    return existing ?? { dateMs: date.getTime(), point: null };
  });
}

export async function reviewPackFlipPlateausUtil(
  input: ReviewPackFlipPlateausInput,
): Promise<PackFlipPlateauReviewResult> {
  const konkName = input.konkName;
  const dates = [...input.dates].sort((a, b) => a.getTime() - b.getTime());
  if (dates.length === 0) {
    return { konkName, dates: [], patched: [], priceOnly: [], ambiguous: [] };
  }

  const fromYmd = toUtcYmd(dates[0]!);
  const toYmd = toUtcYmd(dates[dates.length - 1]!);
  const [histories, skuMeta] = await Promise.all([
    loadKonkSkuSliceHistories(konkName),
    loadSkuMetaByProductId(konkName),
  ]);

  const patched: PackFlipPlateauFinding[] = [];
  const ambiguous: PackFlipPlateauFinding[] = [];
  const priceOnly: PackFlipFinding[] = [];
  const patchedDates = new Set<string>();

  for (const [productId, series] of histories) {
    const meta = skuMeta.get(productId);
    const found = collectPlateauFindings(productId, meta, series, fromYmd, toYmd);
    patched.push(...found.patched);
    ambiguous.push(...found.ambiguous);
    for (const finding of found.patched) {
      patchedDates.add(`${productId}:${finding.date}`);
    }
    priceOnly.push(
      ...collectPriceOnlyFindings(
        productId,
        meta,
        windowSeriesForDates(series, dates),
        patchedDates,
      ),
    );
  }

  return {
    konkName,
    dates: dates.map(toUtcYmd),
    patched,
    priceOnly,
    ambiguous,
  };
}
