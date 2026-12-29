import { normalizeCompetitorName } from "./excludedCompetitors.js";

/** Ночной group-срез: листинг товарных групп. */
export const GROUP_SLICE_SCRAPE_KONKS = ["balun2027", "partymall", "svbum"] as const;

/** Ночной sku-срез: страница каждого sliced SKU. */
export const SKU_SLICE_SCRAPE_KONKS = ["perfect", "yumin", "sharte"] as const;

/** Ночной idle: без HTTP, точки `-1/-1`. */
export const IDLE_SLICE_KONKS = ["air"] as const;

/** Не входят в серверный scrape срезов. */
export const SKIP_SCRAPE_KONKS = ["yumi", "dojdevik", "balun"] as const;

export type GroupSliceScrapeKonk = (typeof GROUP_SLICE_SCRAPE_KONKS)[number];
export type SkuSliceScrapeKonk = (typeof SKU_SLICE_SCRAPE_KONKS)[number];
export type IdleSliceKonk = (typeof IDLE_SLICE_KONKS)[number];
export type SkipScrapeKonk = (typeof SKIP_SCRAPE_KONKS)[number];

const GROUP_SLICE_SCRAPE_SET = new Set<string>(GROUP_SLICE_SCRAPE_KONKS);
const SKU_SLICE_SCRAPE_SET = new Set<string>(SKU_SLICE_SCRAPE_KONKS);
const IDLE_SLICE_SET = new Set<string>(IDLE_SLICE_KONKS);
const SKIP_SCRAPE_SET = new Set<string>(SKIP_SCRAPE_KONKS);

function toSetHas(set: Set<string>, konkName: string): boolean {
  return set.has(normalizeCompetitorName(konkName));
}

export function isGroupSliceScrapeKonk(konkName: string): boolean {
  return toSetHas(GROUP_SLICE_SCRAPE_SET, konkName);
}

export function isSkuSliceScrapeKonk(konkName: string): boolean {
  return toSetHas(SKU_SLICE_SCRAPE_SET, konkName);
}

export function isIdleSliceKonk(konkName: string): boolean {
  return toSetHas(IDLE_SLICE_SET, konkName);
}

export function isSkipScrapeKonk(konkName: string): boolean {
  return toSetHas(SKIP_SCRAPE_SET, konkName);
}

/** Ночной cron и rollup: group + sku + idle, без skip. */
export function getNightSkuSliceKonkNames(): string[] {
  return [...GROUP_SLICE_SCRAPE_KONKS, ...SKU_SLICE_SCRAPE_KONKS, ...IDLE_SLICE_KONKS];
}

/** Server compensation: group + sku scrape, без idle air и skip. */
export function isCompensationScrapeKonk(konkName: string): boolean {
  return isGroupSliceScrapeKonk(konkName) || isSkuSliceScrapeKonk(konkName);
}

export function getSkipScrapeKonkNames(): string[] {
  return [...SKIP_SCRAPE_KONKS];
}
