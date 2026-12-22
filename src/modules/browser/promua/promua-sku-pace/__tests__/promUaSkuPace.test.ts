import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../../utils/delay.js", () => ({
  delay: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../../../../../utils/jitterMs.js", () => ({
  jitterMs: vi.fn(() => 50),
}));

import { delay } from "../../../../../utils/delay.js";
import { pacePromUaSku, resolvePromUaSkuPauseMs } from "../promUaSkuPace.js";

describe("resolvePromUaSkuPauseMs", () => {
  it("pads a fast scrape up to the 4000ms target plus jitter", () => {
    expect(resolvePromUaSkuPauseMs(500, 100)).toBe(3600);
  });

  it("returns 0 when scrape already took the full cycle", () => {
    expect(resolvePromUaSkuPauseMs(4000, 200)).toBe(0);
    expect(resolvePromUaSkuPauseMs(5500, 200)).toBe(0);
  });

  it("treats invalid elapsed as 0", () => {
    expect(resolvePromUaSkuPauseMs(Number.NaN, 0)).toBe(4000);
  });

  it("clamps jitter into 0–200", () => {
    expect(resolvePromUaSkuPauseMs(4000 - 1, -10)).toBe(1);
    expect(resolvePromUaSkuPauseMs(0, 999)).toBe(4200);
    expect(resolvePromUaSkuPauseMs(0, Number.NaN)).toBe(4000);
  });
});

describe("pacePromUaSku", () => {
  afterEach(() => {
    vi.mocked(delay).mockClear();
  });

  it("delays remaining cycle when scrape was fast", async () => {
    await pacePromUaSku(1_000, 1_200);
    expect(delay).toHaveBeenCalledWith(3850);
  });

  it("does not delay when scrape already exceeded the cycle", async () => {
    await pacePromUaSku(1_000, 6_000);
    expect(delay).not.toHaveBeenCalled();
  });
});
