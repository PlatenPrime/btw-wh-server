import { describe, expect, it, vi } from "vitest";

vi.mock("../../../browser/air/utils/airIdleMode.js", () => ({
  AIR_IDLE_MODE: true,
}));

import { isAirIdleSkuSlice } from "../isAirIdleSkuSlice.js";

describe("isAirIdleSkuSlice", () => {
  it("is true for air when idle mode is on", () => {
    expect(isAirIdleSkuSlice("air")).toBe(true);
    expect(isAirIdleSkuSlice(" AIR ")).toBe(true);
  });

  it("is false for other konks", () => {
    expect(isAirIdleSkuSlice("perfect")).toBe(false);
    expect(isAirIdleSkuSlice("balun2027")).toBe(false);
  });
});
