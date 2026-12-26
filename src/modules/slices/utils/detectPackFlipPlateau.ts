import {
  isUsablePackFlipPoint,
  nearestIntegerFactor,
  roundMoney,
  type SeriesDay,
  type SlicePoint,
} from "./detectPackFlipSpike.js";

/** Продажи на краю плато сдвигают stock ratio сильнее, чем 5% cron-детектора. */
export const PACK_FLIP_PLATEAU_FACTOR_REL_TOL = 0.15;

export type StockLedPackJump = {
  factor: number;
  currStockScaledUp: boolean;
};

export type PackFlipPlateauDayPatch = {
  index: number;
  from: SlicePoint;
  patched: SlicePoint;
};

export type PackFlipPlateauSegment = {
  kind: "inverse" | "ambiguous";
  startIndex: number;
  endIndex: number;
  factor: number;
  leftAnchorIndex: number | null;
  rightAnchorIndex: number | null;
  anomalyStockScaledUp: boolean;
  days: PackFlipPlateauDayPatch[];
};

export type PackFlipPreviewAction = "keep" | "rescale" | "anchor" | "skip";

export type PackFlipPreviewDay = {
  dateMs: number;
  from: SlicePoint | null;
  to: SlicePoint | null;
  action: PackFlipPreviewAction;
};

export type PackFlipAnchorPreview = {
  segments: PackFlipPlateauSegment[];
  suggestedAnchorDates: string[];
  confirmedAnchorDates: string[];
  days: PackFlipPreviewDay[];
};

function usableIndexBefore(series: SeriesDay[], index: number): number | null {
  for (let i = index - 1; i >= 0; i--) {
    if (isUsablePackFlipPoint(series[i]?.point)) return i;
  }
  return null;
}

function usableIndexAfter(series: SeriesDay[], index: number): number | null {
  for (let i = index + 1; i < series.length; i++) {
    if (isUsablePackFlipPoint(series[i]?.point)) return i;
  }
  return null;
}

function stockRatio(a: number, b: number): number {
  return a > b ? a / b : b / a;
}

export function dateMsToYmd(dateMs: number): string {
  return new Date(dateMs).toISOString().slice(0, 10);
}

export function detectStockLedPackJump(
  prev: SlicePoint,
  curr: SlicePoint,
): StockLedPackJump | null {
  if (!isUsablePackFlipPoint(prev) || !isUsablePackFlipPoint(curr)) return null;

  const stockUp = curr.stock > prev.stock;
  const priceDown = curr.price < prev.price;
  const stockDown = curr.stock < prev.stock;
  const priceUp = curr.price > prev.price;
  if (!((stockUp && priceDown) || (stockDown && priceUp))) return null;

  const factor = nearestIntegerFactor(curr.stock / prev.stock, PACK_FLIP_PLATEAU_FACTOR_REL_TOL);
  if (factor === null) return null;

  return { factor, currStockScaledUp: stockUp };
}

export function rescalePointByPackFactor(
  point: SlicePoint,
  factor: number,
  stockScaledUp: boolean,
): SlicePoint | null {
  if (!isUsablePackFlipPoint(point) || factor < 2) return null;
  const patched = stockScaledUp
    ? {
        stock: Math.round(point.stock / factor),
        price: roundMoney(point.price * factor),
      }
    : {
        stock: Math.round(point.stock * factor),
        price: roundMoney(point.price / factor),
      };
  if (patched.stock <= 0 || patched.price <= 0) return null;
  return patched;
}

function isSamePackScale(a: SlicePoint, b: SlicePoint): boolean {
  if (!isUsablePackFlipPoint(a) || !isUsablePackFlipPoint(b)) return false;
  if (detectStockLedPackJump(a, b)) return false;
  return stockRatio(a.stock, b.stock) < 2;
}

function isReturnedToAnchorScale(anchor: SlicePoint, candidate: SlicePoint): boolean {
  if (!isUsablePackFlipPoint(anchor) || !isUsablePackFlipPoint(candidate)) return false;
  if (detectStockLedPackJump(anchor, candidate)) return false;
  return nearestIntegerFactor(candidate.price / anchor.price) === null;
}

function scaledStockDistance(
  anomaly: SlicePoint,
  anchor: SlicePoint,
  factor: number,
  anomalyStockScaledUp: boolean,
): number {
  const scaled = anomalyStockScaledUp ? anomaly.stock / factor : anomaly.stock * factor;
  const denom = Math.max(Math.abs(anchor.stock), 1e-9);
  return Math.abs(scaled - anchor.stock) / denom;
}

export function pickPlateauFactor(
  left: SlicePoint | null,
  right: SlicePoint | null,
  first: SlicePoint,
  last: SlicePoint,
  anomalyStockScaledUp: boolean,
): number | null {
  const leftFactor =
    left !== null
      ? nearestIntegerFactor(left.stock / first.stock, PACK_FLIP_PLATEAU_FACTOR_REL_TOL)
      : null;
  const rightFactor =
    right !== null
      ? nearestIntegerFactor(right.stock / last.stock, PACK_FLIP_PLATEAU_FACTOR_REL_TOL)
      : null;

  if (leftFactor !== null && rightFactor !== null && leftFactor === rightFactor) {
    return leftFactor;
  }

  const scored: Array<{ factor: number; distance: number }> = [];
  if (leftFactor !== null && left !== null) {
    scored.push({
      factor: leftFactor,
      distance: scaledStockDistance(first, left, leftFactor, anomalyStockScaledUp),
    });
  }
  if (rightFactor !== null && right !== null) {
    scored.push({
      factor: rightFactor,
      distance: scaledStockDistance(last, right, rightFactor, anomalyStockScaledUp),
    });
  }
  if (scored.length === 0) return leftFactor ?? rightFactor;
  scored.sort((a, b) => a.distance - b.distance);
  return scored[0]?.factor ?? null;
}

function buildDayPatches(
  series: SeriesDay[],
  startIndex: number,
  endIndex: number,
  factor: number,
  anomalyStockScaledUp: boolean,
): PackFlipPlateauDayPatch[] {
  const days: PackFlipPlateauDayPatch[] = [];
  for (let i = startIndex; i <= endIndex; i++) {
    const point = series[i]?.point;
    if (!isUsablePackFlipPoint(point)) continue;
    const patched = rescalePointByPackFactor(point, factor, anomalyStockScaledUp);
    if (!patched) continue;
    days.push({ index: i, from: point, patched });
  }
  return days;
}

function extendPlateau(series: SeriesDay[], startIndex: number, leftAnchor: SlicePoint): number {
  let endIndex = startIndex;
  const startPoint = series[startIndex]?.point;
  if (!isUsablePackFlipPoint(startPoint)) return startIndex;

  for (let i = startIndex + 1; i < series.length; i++) {
    const point = series[i]?.point;
    if (!isUsablePackFlipPoint(point)) continue;
    if (isReturnedToAnchorScale(leftAnchor, point)) break;
    if (!isSamePackScale(startPoint, point) && !detectStockLedPackJump(leftAnchor, point)) {
      break;
    }
    endIndex = i;
  }
  return endIndex;
}

/**
 * Ищет плато кратной инверсии stock/price.
 * Фактор берётся с остатка; цена должна прыгнуть в противоположную сторону,
 * но не обязана совпасть с тем же целым множителем (скидка поверх фасовки).
 */
export function detectPackFlipPlateauSegments(series: SeriesDay[]): PackFlipPlateauSegment[] {
  const segments: PackFlipPlateauSegment[] = [];
  let i = 0;

  while (i < series.length) {
    const curr = series[i]?.point;
    if (!isUsablePackFlipPoint(curr)) {
      i += 1;
      continue;
    }

    const leftIndex = usableIndexBefore(series, i);
    if (leftIndex === null) {
      i += 1;
      continue;
    }

    const left = series[leftIndex]?.point;
    if (!isUsablePackFlipPoint(left)) {
      i += 1;
      continue;
    }

    const enter = detectStockLedPackJump(left, curr);
    if (!enter) {
      i += 1;
      continue;
    }

    const endIndex = extendPlateau(series, i, left);
    const last = series[endIndex]?.point;
    if (!isUsablePackFlipPoint(last)) {
      i = endIndex + 1;
      continue;
    }

    const rightIndex = usableIndexAfter(series, endIndex);
    const right = rightIndex !== null ? (series[rightIndex]?.point ?? null) : null;
    const rightUsable = isUsablePackFlipPoint(right) ? right : null;
    const returned =
      rightUsable !== null &&
      detectStockLedPackJump(last, rightUsable) !== null &&
      isReturnedToAnchorScale(left, rightUsable);

    const factor = pickPlateauFactor(
      left,
      returned ? rightUsable : null,
      curr,
      last,
      enter.currStockScaledUp,
    );
    if (factor === null) {
      i = endIndex + 1;
      continue;
    }

    const kind: PackFlipPlateauSegment["kind"] = returned ? "inverse" : "ambiguous";
    segments.push({
      kind,
      startIndex: i,
      endIndex,
      factor,
      leftAnchorIndex: leftIndex,
      rightAnchorIndex: returned ? rightIndex : null,
      anomalyStockScaledUp: enter.currStockScaledUp,
      days:
        kind === "inverse"
          ? buildDayPatches(series, i, endIndex, factor, enter.currStockScaledUp)
          : [],
    });

    // Return day of a closed sandwich is an anchor, not a new pack-flip enter.
    i = returned && rightIndex !== null ? rightIndex + 1 : endIndex + 1;
  }

  return segments;
}

export function suggestedAnchorDatesForSegments(
  series: SeriesDay[],
  segments: PackFlipPlateauSegment[],
): string[] {
  const dates = new Set<string>();
  for (const segment of segments) {
    if (segment.leftAnchorIndex !== null) {
      const day = series[segment.leftAnchorIndex];
      if (day) dates.add(dateMsToYmd(day.dateMs));
    }
    if (segment.rightAnchorIndex !== null) {
      const day = series[segment.rightAnchorIndex];
      if (day) dates.add(dateMsToYmd(day.dateMs));
    }
  }
  return [...dates].sort();
}

function resolveAnchorIndexes(series: SeriesDay[], anchorDates: string[]): number[] {
  const wanted = new Set(anchorDates);
  const indexes: number[] = [];
  for (let i = 0; i < series.length; i++) {
    const day = series[i];
    if (!day || !isUsablePackFlipPoint(day.point)) continue;
    if (wanted.has(dateMsToYmd(day.dateMs))) indexes.push(i);
  }
  return indexes;
}

function findNearestAnchorIndex(index: number, anchorIndexes: number[]): number | null {
  let best: number | null = null;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const anchorIndex of anchorIndexes) {
    const dist = Math.abs(anchorIndex - index);
    if (dist < bestDist) {
      best = anchorIndex;
      bestDist = dist;
    }
  }
  return best;
}

function segmentHasConfirmedAnchor(
  segment: PackFlipPlateauSegment,
  anchorIndexSet: Set<number>,
): boolean {
  if (segment.leftAnchorIndex !== null && anchorIndexSet.has(segment.leftAnchorIndex)) {
    return true;
  }
  if (segment.rightAnchorIndex !== null && anchorIndexSet.has(segment.rightAnchorIndex)) {
    return true;
  }
  return false;
}

function rebuildSegmentDays(
  series: SeriesDay[],
  segment: PackFlipPlateauSegment,
): PackFlipPlateauDayPatch[] {
  return buildDayPatches(
    series,
    segment.startIndex,
    segment.endIndex,
    segment.factor,
    segment.anomalyStockScaledUp,
  );
}

/**
 * Preview перерасчёта: без якорей — предложенные соседи sandwich-сегментов;
 * с якорями — rescale дней, которые всё ещё на масштабе пачек относительно якоря.
 */
export function previewPackFlipFromAnchors(
  series: SeriesDay[],
  anchorDates: string[] = [],
): PackFlipAnchorPreview {
  const detected = detectPackFlipPlateauSegments(series);
  const suggestedAnchorDates = suggestedAnchorDatesForSegments(series, detected);
  const confirmedAnchorDates = [...new Set(anchorDates)].sort();
  const confirmedIndexes = resolveAnchorIndexes(series, confirmedAnchorDates);
  const confirmedIndexSet = new Set(confirmedIndexes);
  const useConfirmed = confirmedIndexes.length > 0;

  const segments: PackFlipPlateauSegment[] = detected.map((segment) => {
    if (!useConfirmed) return segment;
    const hasAnchor = segmentHasConfirmedAnchor(segment, confirmedIndexSet);
    if (!hasAnchor) {
      return { ...segment, kind: "ambiguous", days: [] };
    }

    const nearest = findNearestAnchorIndex(segment.startIndex, confirmedIndexes);
    const anchorPoint = nearest !== null ? series[nearest]?.point : null;
    const firstPoint = series[segment.startIndex]?.point;
    let factor = segment.factor;
    let anomalyStockScaledUp = segment.anomalyStockScaledUp;
    if (isUsablePackFlipPoint(anchorPoint) && isUsablePackFlipPoint(firstPoint)) {
      const jump = detectStockLedPackJump(anchorPoint, firstPoint);
      if (jump) {
        factor = jump.factor;
        anomalyStockScaledUp = jump.currStockScaledUp;
        const lastPoint = series[segment.endIndex]?.point;
        const rightPoint =
          segment.rightAnchorIndex !== null ? series[segment.rightAnchorIndex]?.point : null;
        const picked = pickPlateauFactor(
          anchorPoint,
          isUsablePackFlipPoint(rightPoint) ? rightPoint : null,
          firstPoint,
          isUsablePackFlipPoint(lastPoint) ? lastPoint : firstPoint,
          anomalyStockScaledUp,
        );
        if (picked !== null) factor = picked;
      }
    }

    const next: PackFlipPlateauSegment = {
      ...segment,
      kind: "inverse",
      factor,
      anomalyStockScaledUp,
      days: [],
    };
    next.days = rebuildSegmentDays(series, next);
    return next;
  });

  const patchByIndex = new Map<number, SlicePoint>();
  for (const segment of segments) {
    if (segment.kind !== "inverse") continue;
    if (useConfirmed && !segmentHasConfirmedAnchor(segment, confirmedIndexSet)) continue;
    for (const day of segment.days) {
      patchByIndex.set(day.index, day.patched);
    }
  }

  const days: PackFlipPreviewDay[] = series.map((day, index) => {
    const from = isUsablePackFlipPoint(day.point) ? day.point : (day.point ?? null);
    if (!isUsablePackFlipPoint(day.point)) {
      return { dateMs: day.dateMs, from: from ?? null, to: from ?? null, action: "skip" };
    }
    if (confirmedIndexSet.has(index)) {
      return { dateMs: day.dateMs, from: day.point, to: day.point, action: "anchor" };
    }
    const patched = patchByIndex.get(index);
    if (patched) {
      return { dateMs: day.dateMs, from: day.point, to: patched, action: "rescale" };
    }
    return { dateMs: day.dateMs, from: day.point, to: day.point, action: "keep" };
  });

  return {
    segments,
    suggestedAnchorDates,
    confirmedAnchorDates,
    days,
  };
}
