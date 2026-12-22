import { describe, expect, it } from "vitest";
import {
  PROMUA_MAX_SKU_CYCLE_MS,
  PROMUA_MAX_SKU_PER_HOUR,
  PROMUA_MIN_HTTP_GAP_MS,
  PROMUA_MIN_SKU_CYCLE_MS,
  PROMUA_MIN_SKU_PER_HOUR,
  PROMUA_RATE_LIMIT_COOLDOWN_MS,
  PROMUA_TARGET_SKU_CYCLE_MS,
  PROMUA_TARGET_SKU_PER_HOUR,
} from "../promUaScrapeThrottle.js";

describe("promUaScrapeThrottle constants", () => {
  it("targets 700 SKU/hour in the 600–800 corridor", () => {
    expect(PROMUA_TARGET_SKU_PER_HOUR).toBe(700);
    expect(PROMUA_MIN_SKU_PER_HOUR).toBe(600);
    expect(PROMUA_MAX_SKU_PER_HOUR).toBe(800);
    expect(PROMUA_TARGET_SKU_CYCLE_MS).toBe(5143);
    expect(PROMUA_MIN_SKU_CYCLE_MS).toBe(4500);
    expect(PROMUA_MAX_SKU_CYCLE_MS).toBe(6000);
  });

  it("keeps HTTP gap and 429 cooldown", () => {
    expect(PROMUA_MIN_HTTP_GAP_MS).toBe(300);
    expect(PROMUA_RATE_LIMIT_COOLDOWN_MS).toBe(60_000);
  });
});
