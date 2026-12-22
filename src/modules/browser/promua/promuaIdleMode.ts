/**
 * Холостой режим Prom company site (Balun, Dojdevik): сервер не ходит в сеть.
 * Stock/live/срезы возвращают -1/-1. Group listing crawl бросает PromUaServerIdleError.
 * Refill товарных групп и компенсация срезов — на клиенте.
 *
 * Для возврата к серверному scrape — установить в `false`.
 */
export const PROMUA_IDLE_MODE = true;
