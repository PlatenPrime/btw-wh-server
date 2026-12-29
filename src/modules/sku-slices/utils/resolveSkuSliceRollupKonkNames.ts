import { getNightSkuSliceKonkNames } from "../../slices/config/scrapeCompetitors.js";

/**
 * Konks ночного rollup: явный scrape-список, без distinct по каталогу SKU.
 */
export async function resolveSkuSliceRollupKonkNames(): Promise<string[]> {
  return getNightSkuSliceKonkNames();
}
