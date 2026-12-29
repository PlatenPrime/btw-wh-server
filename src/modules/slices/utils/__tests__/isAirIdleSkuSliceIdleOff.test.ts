import { describe, expect, it, vi } from "vitest";

vi.mock("../../../browser/air/utils/airIdleMode.js", () => ({
  AIR_IDLE_MODE: false,
}));

import { isAirIdleSkuSlice } from "../isAirIdleSkuSlice.js";

describe("isAirIdleSkuSlice (idle off)", () => {
  it("is false for air when idle mode is off", () => {
    expect(isAirIdleSkuSlice("air")).toBe(false);
  });
});
