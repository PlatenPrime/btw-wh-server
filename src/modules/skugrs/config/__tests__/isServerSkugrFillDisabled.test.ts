import { describe, expect, it } from "vitest";
import { isServerSkugrFillDisabled } from "../isServerSkugrFillDisabled.js";

describe("isServerSkugrFillDisabled (AIR_IDLE_MODE on)", () => {
  it("disables air regardless of casing", () => {
    expect(isServerSkugrFillDisabled("air")).toBe(true);
    expect(isServerSkugrFillDisabled("AIR")).toBe(true);
    expect(isServerSkugrFillDisabled(" Air ")).toBe(true);
  });

  it("disables Prom company site konks while PROMUA_IDLE_MODE is on", () => {
    expect(isServerSkugrFillDisabled("balun")).toBe(true);
    expect(isServerSkugrFillDisabled("dojdevik")).toBe(true);
  });

  it("does not disable other competitors", () => {
    expect(isServerSkugrFillDisabled("yumi")).toBe(false);
    expect(isServerSkugrFillDisabled("")).toBe(false);
  });
});
