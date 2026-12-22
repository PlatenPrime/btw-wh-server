import { describe, expect, it } from "vitest";
import {
  PROMUA_MAX_SKU_PER_HOUR,
  PROMUA_MIN_HTTP_GAP_MS,
  PROMUA_MIN_SKU_CYCLE_MS,
  PROMUA_MIN_SKU_PER_HOUR,
  PROMUA_RATE_LIMIT_COOLDOWN_MS,
  PROMUA_SKU_PACE_JITTER_MAX_MS,
  PROMUA_SKU_PACE_JITTER_MIN_MS,
  PROMUA_TARGET_SKU_CYCLE_MS,
  PROMUA_TARGET_SKU_PER_HOUR,
} from "../promUaScrapeThrottle.js";

describe("promUaScrapeThrottle constants", () => {
  it("targets 900 SKU/hour in the 800–1000 corridor", () => {
    expect(PROMUA_TARGET_SKU_PER_HOUR).toBe(900);
    expect(PROMUA_MIN_SKU_PER_HOUR).toBe(800);
    expect(PROMUA_MAX_SKU_PER_HOUR).toBe(1000);
    expect(PROMUA_TARGET_SKU_CYCLE_MS).toBe(4000);
    expect(PROMUA_MIN_SKU_CYCLE_MS).toBe(3600);
  });

  it("keeps HTTP gap and small SKU jitter", () => {
    expect(PROMUA_MIN_HTTP_GAP_MS).toBe(300);
    expect(PROMUA_SKU_PACE_JITTER_MIN_MS).toBe(0);
    expect(PROMUA_SKU_PACE_JITTER_MAX_MS).toBe(200);
    expect(PROMUA_RATE_LIMIT_COOLDOWN_MS).toBe(60_000);
  });
});
