import { AIR_IDLE_MODE } from "../../browser/air/utils/airIdleMode.js";
import { isIdleSliceKonk } from "../config/scrapeCompetitors.js";

/** Ночной idle air: без HTTP, массовая запись `-1/-1`. */
export function isAirIdleSkuSlice(konkName: string): boolean {
  return AIR_IDLE_MODE && isIdleSliceKonk(konkName);
}
