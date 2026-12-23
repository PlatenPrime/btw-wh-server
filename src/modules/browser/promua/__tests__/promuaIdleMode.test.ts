import { describe, expect, it } from "vitest";
import { isPromUaIdleSliceKonk, PROMUA_IDLE_MODE } from "../promuaIdleMode.js";

describe("PROMUA_IDLE_MODE", () => {
  it("is enabled until server Prom scrape is restored", () => {
    expect(PROMUA_IDLE_MODE).toBe(true);
  });
});

describe("isPromUaIdleSliceKonk", () => {
  it("is true for Prom company site while idle is on", () => {
    expect(isPromUaIdleSliceKonk("balun")).toBe(true);
    expect(isPromUaIdleSliceKonk(" Dojdevik ")).toBe(true);
  });

  it("is false for other konks", () => {
    expect(isPromUaIdleSliceKonk("air")).toBe(false);
    expect(isPromUaIdleSliceKonk("perfect")).toBe(false);
  });
});
