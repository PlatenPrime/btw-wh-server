import { AIR_IDLE_MODE } from "../../browser/air/utils/airIdleMode.js";
import { PROMUA_IDLE_MODE } from "../../browser/promua/promuaIdleMode.js";
import { AIR_CLIENT_SKUGR_KONK } from "../constants/airClientSkugrFill.js";
import { isPromUaCompanySiteKonk } from "../../slices/config/promUaCompanySiteKonks.js";
import { normalizeCompetitorName } from "../../slices/config/excludedCompetitors.js";

/**
 * Серверный crawl refill группы выключен: air при AIR_IDLE_MODE,
 * balun/dojdevik при PROMUA_IDLE_MODE.
 * Cron скипает такие группы; ручной fill-skus отвечает CLIENT_INGEST_REQUIRED.
 */
export function isServerSkugrFillDisabled(konkName: string): boolean {
  const normalized = normalizeCompetitorName(konkName);
  if (normalized === AIR_CLIENT_SKUGR_KONK && AIR_IDLE_MODE) {
    return true;
  }
  return isPromUaCompanySiteKonk(normalized) && PROMUA_IDLE_MODE;
}
