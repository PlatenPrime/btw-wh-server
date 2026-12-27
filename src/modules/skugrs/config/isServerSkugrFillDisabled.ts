import { AIR_IDLE_MODE } from "../../browser/air/utils/airIdleMode.js";
import { AIR_CLIENT_SKUGR_KONK } from "../constants/airClientSkugrFill.js";
import { normalizeCompetitorName } from "../../slices/config/excludedCompetitors.js";
import { isInactiveCompetitor } from "../../slices/config/inactiveCompetitors.js";

/**
 * Серверный crawl refill группы выключен: air при AIR_IDLE_MODE, inactive konks всегда.
 * Cron скипает такие группы; fill-skus для inactive падает INACTIVE_COMPETITOR, для air idle — CLIENT_INGEST_REQUIRED.
 */
export function isServerSkugrFillDisabled(konkName: string): boolean {
  const normalized = normalizeCompetitorName(konkName);
  if (isInactiveCompetitor(normalized)) {
    return true;
  }
  return normalized === AIR_CLIENT_SKUGR_KONK && AIR_IDLE_MODE;
}
