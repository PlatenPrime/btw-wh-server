import { normalizeCompetitorName } from "./excludedCompetitors.js";
import { isPromUaCompanySiteKonk } from "./promUaCompanySiteKonks.js";

/** Konks, для которых срез дозаполняется client-ingest. */
export const CLIENT_SLICE_INGEST_KONKS = ["air", "balun", "dojdevik"] as const;

export type ClientSliceIngestKonk = (typeof CLIENT_SLICE_INGEST_KONKS)[number];

const CLIENT_SLICE_INGEST_KONK_SET = new Set<string>(CLIENT_SLICE_INGEST_KONKS);

export function isClientSliceIngestKonk(konkName: string): boolean {
  return CLIENT_SLICE_INGEST_KONK_SET.has(normalizeCompetitorName(konkName));
}

export function isPromUaClientSliceIngestKonk(konkName: string): boolean {
  return isPromUaCompanySiteKonk(konkName);
}

/** Konks, для которых fill групп идёт через client-ingest при idle. */
export const CLIENT_SKUGR_FILL_KONKS = CLIENT_SLICE_INGEST_KONKS;

export function isClientSkugrFillKonk(konkName: string): boolean {
  return isClientSliceIngestKonk(konkName);
}
