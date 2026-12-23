import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../utils/delay.js", () => ({
  delay: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../../../../utils/jitterMs.js", () => ({
  jitterMs: vi.fn((min: number) => min),
}));
vi.mock("../../../browser/promua/promua-sku-pace/promUaSkuPace.js", () => ({
  pacePromUaSku: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../../../browser/promua/promuaIdleMode.js", () => ({
  PROMUA_IDLE_MODE: false,
  isPromUaIdleSliceKonk: vi.fn(() => false),
}));

import { delay } from "../../../../utils/delay.js";
import { jitterMs } from "../../../../utils/jitterMs.js";
import { pacePromUaSku } from "../../../browser/promua/promua-sku-pace/promUaSkuPace.js";
import { isPromUaIdleSliceKonk } from "../../../browser/promua/promuaIdleMode.js";
import { delayAfterSkuFetch } from "../delayAfterSkuFetch.js";

describe("delayAfterSkuFetch", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("uses adaptive Prom pace for balun", async () => {
    await delayAfterSkuFetch("balun", 123);
    expect(pacePromUaSku).toHaveBeenCalledWith(123);
    expect(delay).not.toHaveBeenCalled();
  });

  it("skips Prom pace while idle", async () => {
    vi.mocked(isPromUaIdleSliceKonk).mockReturnValueOnce(true);
    await delayAfterSkuFetch("balun", 123);
    expect(pacePromUaSku).not.toHaveBeenCalled();
    expect(delay).not.toHaveBeenCalled();
  });

  it("uses skuSlice jitter for non-Prom konk", async () => {
    await delayAfterSkuFetch("perfect", 123);
    expect(pacePromUaSku).not.toHaveBeenCalled();
    expect(jitterMs).toHaveBeenCalledWith(500, 1500);
    expect(delay).toHaveBeenCalledWith(500);
  });
});
