/** Target SKU scrape rate per Prom konk on a shared Railway IP. */
export const PROMUA_TARGET_SKU_PER_HOUR = 900;
export const PROMUA_MAX_SKU_PER_HOUR = 1000;
export const PROMUA_MIN_SKU_PER_HOUR = 800;

/** 3600_000 / 900. */
export const PROMUA_TARGET_SKU_CYCLE_MS = Math.round(3_600_000 / PROMUA_TARGET_SKU_PER_HOUR);

/** 3600_000 / 1000 — hard ceiling so the average stays ≤ 1000 SKU/hour. */
export const PROMUA_MIN_SKU_CYCLE_MS = Math.round(3_600_000 / PROMUA_MAX_SKU_PER_HOUR);

export const PROMUA_MIN_HTTP_GAP_MS = 300;

export const PROMUA_SKU_PACE_JITTER_MIN_MS = 0;
export const PROMUA_SKU_PACE_JITTER_MAX_MS = 200;

/** After HTTP 429, no Prom request in this process until the cooldown elapses. */
export const PROMUA_RATE_LIMIT_COOLDOWN_MS = 60_000;
