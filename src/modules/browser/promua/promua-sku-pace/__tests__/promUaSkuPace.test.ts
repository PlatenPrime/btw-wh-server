import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../../utils/delay.js", () => ({
  delay: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../../../../../utils/jitterMs.js", () => ({
  jitterMs: vi.fn(() => 5250),
}));

import { delay } from "../../../../../utils/delay.js";
import { jitterMs } from "../../../../../utils/jitterMs.js";
import { pacePromUaSku, resolvePromUaSkuPauseMs } from "../promUaSkuPace.js";

describe("resolvePromUaSkuPauseMs", () => {
  it("pads a fast scrape up to the jittered cycle, without a 5143ms floor", () => {
    expect(resolvePromUaSkuPauseMs(500, 5250)).toBe(4750);
    expect(resolvePromUaSkuPauseMs(0, 4500)).toBe(4500);
    expect(resolvePromUaSkuPauseMs(0, 6000)).toBe(6000);
  });

  it("returns 0 when scrape already took the drawn cycle", () => {
    expect(resolvePromUaSkuPauseMs(5250, 5250)).toBe(0);
    expect(resolvePromUaSkuPauseMs(6100, 6000)).toBe(0);
  });

  it("treats invalid elapsed as 0", () => {
    expect(resolvePromUaSkuPauseMs(Number.NaN, 5250)).toBe(5250);
  });

  it("clamps cycle into 4500–6000 and falls back when cycle is invalid", () => {
    expect(resolvePromUaSkuPauseMs(0, 4000)).toBe(4500);
    expect(resolvePromUaSkuPauseMs(0, 7000)).toBe(6000);
    expect(resolvePromUaSkuPauseMs(0, Number.NaN)).toBe(4500);
  });
});

describe("pacePromUaSku", () => {
  afterEach(() => {
    vi.mocked(delay).mockClear();
    vi.mocked(jitterMs).mockClear();
  });

  it("delays remaining jittered cycle when scrape was fast", async () => {
    await pacePromUaSku(1_000, 1_200);
    expect(jitterMs).toHaveBeenCalledWith(4500, 6000);
    expect(delay).toHaveBeenCalledWith(5050);
  });

  it("does not delay when scrape already exceeded the cycle", async () => {
    await pacePromUaSku(1_000, 8_000);
    expect(delay).not.toHaveBeenCalled();
  });
});
