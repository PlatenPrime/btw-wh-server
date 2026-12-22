import { AIR_CLIENT_SKUGR_KONK } from "../../../constants/airClientSkugrFill.js";
import { Skugr } from "../../../models/Skugr.js";
import { isClientSkugrFillKonk } from "../../../../slices/config/clientIngestKonks.js";
import { normalizeCompetitorName } from "../../../../slices/config/excludedCompetitors.js";

export type AirClientSkugrPendingItem = {
  skugrId: string;
  title: string;
  url: string;
  prodName: string;
};

export type AirClientSkugrPendingResult = {
  items: AirClientSkugrPendingItem[];
};

/**
 * Товарные группы client-ingest konk с непустым url — очередь client refill.
 */
export async function getClientSkugrPendingUtil(
  konkName: string,
): Promise<AirClientSkugrPendingResult> {
  const normalized = normalizeCompetitorName(konkName);
  if (!isClientSkugrFillKonk(normalized)) {
    throw new Error(`Unsupported client fill konk: ${konkName}`);
  }

  const rows = await Skugr.find({
    konkName: { $regex: new RegExp(`^${normalized}$`, "i") },
  })
    .select("_id title url prodName")
    .lean()
    .exec();

  const items: AirClientSkugrPendingItem[] = [];
  for (const row of rows) {
    const url = (row.url ?? "").trim();
    if (!url) {
      continue;
    }
    items.push({
      skugrId: String(row._id),
      title: (row.title ?? "").trim(),
      url,
      prodName: (row.prodName ?? "").trim(),
    });
  }

  return { items };
}

/**
 * Все Air товарные группы с непустым url — очередь client refill.
 */
export async function getAirClientSkugrPendingUtil(): Promise<AirClientSkugrPendingResult> {
  return getClientSkugrPendingUtil(AIR_CLIENT_SKUGR_KONK);
}
