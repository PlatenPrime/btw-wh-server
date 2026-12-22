/** Target SKU scrape rate per Prom konk on a shared Railway IP. */
export const PROMUA_TARGET_SKU_PER_HOUR = 700;
export const PROMUA_MAX_SKU_PER_HOUR = 800;
export const PROMUA_MIN_SKU_PER_HOUR = 600;

/** 3600_000 / 700 — ориентир среднего, runtime берёт джиттер цикла. */
export const PROMUA_TARGET_SKU_CYCLE_MS = Math.round(3_600_000 / PROMUA_TARGET_SKU_PER_HOUR);

/** 3600_000 / 800 — нижняя граница цикла, потолок часа не выше 800. */
export const PROMUA_MIN_SKU_CYCLE_MS = Math.round(3_600_000 / PROMUA_MAX_SKU_PER_HOUR);

/** 3600_000 / 600 — верхняя граница цикла. */
export const PROMUA_MAX_SKU_CYCLE_MS = Math.round(3_600_000 / PROMUA_MIN_SKU_PER_HOUR);

export const PROMUA_MIN_HTTP_GAP_MS = 300;

/** After HTTP 429, no Prom request in this process until the cooldown elapses. */
export const PROMUA_RATE_LIMIT_COOLDOWN_MS = 60_000;
