import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../utils/delay.js", () => ({
  delay: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../../../../utils/jitterMs.js", () => ({
  jitterMs: vi.fn((min: number) => min),
}));

import { delay } from "../../../../utils/delay.js";
import { jitterMs } from "../../../../utils/jitterMs.js";
import { delayAfterSkuFetch } from "../delayAfterSkuFetch.js";

describe("delayAfterSkuFetch", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("uses skuSlice jitter for any konk including former Prom sites", async () => {
    await delayAfterSkuFetch("balun", 123);
    expect(jitterMs).toHaveBeenCalledWith(500, 1500);
    expect(delay).toHaveBeenCalledWith(500);
  });

  it("uses skuSlice jitter for non-Prom konk", async () => {
    await delayAfterSkuFetch("perfect", 123);
    expect(jitterMs).toHaveBeenCalledWith(500, 1500);
    expect(delay).toHaveBeenCalledWith(500);
  });
});
