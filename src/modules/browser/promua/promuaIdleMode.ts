/**
 * Холостой режим Prom company site (Balun, Dojdevik): сервер не ходит в сеть.
 * Stock/live/срезы возвращают -1/-1. Group listing crawl бросает PromUaServerIdleError.
 * Refill товарных групп и компенсация срезов — на клиенте.
 *
 * Для возврата к серверному scrape — установить в `false`.
 */
import { isPromUaCompanySiteKonk } from "../../slices/config/promUaCompanySiteKonks.js";

export const PROMUA_IDLE_MODE = true;

/** Primary/skugr slice для Prom company site без сети и без scrape-pace. */
export function isPromUaIdleSliceKonk(konkName: string): boolean {
  return PROMUA_IDLE_MODE && isPromUaCompanySiteKonk(konkName);
}
