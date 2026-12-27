import { beforeEach, describe, expect, it, vi } from "vitest";
import { BrowserOriginBlockedError } from "../../../browser/utils/browserOriginBlockedError.js";

vi.mock("../fetchSkuStockWithRetryUtil.js", () => ({
  fetchSkuStockWithRetryUtil: vi.fn(),
}));
vi.mock("../skuSliceMonthStore.js", () => ({
  upsertDayPoint: vi.fn(),
}));
vi.mock("../../../slices/utils/delayAfterSkuFetch.js", () => ({
  delayAfterSkuFetch: vi.fn().mockResolvedValue(undefined),
}));

import { fetchSkuStockWithRetryUtil } from "../fetchSkuStockWithRetryUtil.js";
import { upsertDayPoint } from "../skuSliceMonthStore.js";
import { delayAfterSkuFetch } from "../../../slices/utils/delayAfterSkuFetch.js";
import { runGroupSliceLeftoverProductPages } from "../runGroupSliceLeftoverProductPages.js";

describe("runGroupSliceLeftoverProductPages", () => {
  const sliceDate = new Date("2026-12-27T00:00:00.000Z");

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(upsertDayPoint).mockResolvedValue(undefined);
  });

  it("writes live stock and -1 for night leftovers", async () => {
    vi.mocked(fetchSkuStockWithRetryUtil)
      .mockResolvedValueOnce({ stock: 3, price: 20 })
      .mockResolvedValueOnce({ stock: -1, price: -1 });
    const counters = { count: 0, invalid: 0, errors: 0 };
    const outcome = await runGroupSliceLeftoverProductPages({
      konkName: "partymall",
      sliceDate,
      leftovers: [
        { _id: { toString: () => "s1" }, productId: "partymall-1", url: "u1" },
        { _id: { toString: () => "s2" }, productId: "partymall-2", url: "u2" },
      ],
      counters,
      writeMinusOne: true,
    });
    expect(outcome.abortReason).toBeNull();
    expect(upsertDayPoint).toHaveBeenCalledWith("partymall", "partymall-1", sliceDate, {
      stock: 3,
      price: 20,
    });
    expect(upsertDayPoint).toHaveBeenCalledWith("partymall", "partymall-2", sliceDate, {
      stock: -1,
      price: -1,
    });
    expect(counters).toEqual({ count: 1, invalid: 1, errors: 0 });
    expect(delayAfterSkuFetch).toHaveBeenCalledTimes(1);
  });

  it("compensation skips full -1 writes", async () => {
    vi.mocked(fetchSkuStockWithRetryUtil).mockResolvedValue({ stock: -1, price: -1 });
    const onUpdated = vi.fn();
    const outcome = await runGroupSliceLeftoverProductPages({
      konkName: "partymall",
      sliceDate,
      leftovers: [{ _id: { toString: () => "s1" }, productId: "partymall-1" }],
      writeMinusOne: false,
      onUpdated,
    });
    expect(upsertDayPoint).not.toHaveBeenCalled();
    expect(onUpdated).not.toHaveBeenCalled();
    expect(outcome.updated).toBe(0);
    expect(outcome.refetched).toBe(1);
  });

  it("aborts leftover tail on origin blocked", async () => {
    vi.mocked(fetchSkuStockWithRetryUtil).mockRejectedValue(
      new BrowserOriginBlockedError("blocked", { httpStatus: 520 }),
    );
    const counters = { count: 0, invalid: 0, errors: 0 };
    const outcome = await runGroupSliceLeftoverProductPages({
      konkName: "partymall",
      sliceDate,
      leftovers: [
        { _id: { toString: () => "s1" }, productId: "partymall-1" },
        { _id: { toString: () => "s2" }, productId: "partymall-2" },
      ],
      counters,
      writeMinusOne: true,
    });
    expect(outcome.abortReason).toBe("origin_blocked");
    expect(counters.errors).toBe(2);
    expect(upsertDayPoint).not.toHaveBeenCalled();
  });

  it("writes -1 when night leftover fetch throws a soft error", async () => {
    vi.mocked(fetchSkuStockWithRetryUtil).mockRejectedValue(new Error("network"));
    const counters = { count: 0, invalid: 0, errors: 0 };
    await runGroupSliceLeftoverProductPages({
      konkName: "partymall",
      sliceDate,
      leftovers: [{ _id: { toString: () => "s1" }, productId: "partymall-1" }],
      counters,
      writeMinusOne: true,
    });
    expect(upsertDayPoint).toHaveBeenCalledWith("partymall", "partymall-1", sliceDate, {
      stock: -1,
      price: -1,
    });
    expect(counters).toEqual({ count: 0, invalid: 1, errors: 1 });
  });

  it("skips empty productId leftovers", async () => {
    await runGroupSliceLeftoverProductPages({
      konkName: "partymall",
      sliceDate,
      leftovers: [{ _id: { toString: () => "s1" }, productId: "  " }],
      writeMinusOne: true,
    });
    expect(fetchSkuStockWithRetryUtil).not.toHaveBeenCalled();
  });

  it("treats null stock payload as -1/-1", async () => {
    vi.mocked(fetchSkuStockWithRetryUtil).mockResolvedValue(null);
    const counters = { count: 0, invalid: 0, errors: 0 };
    await runGroupSliceLeftoverProductPages({
      konkName: "partymall",
      sliceDate,
      leftovers: [{ _id: { toString: () => "s1" }, productId: "partymall-1" }],
      counters,
      writeMinusOne: true,
    });
    expect(counters.invalid).toBe(1);
  });

  it("compensation leftover throw does not write -1", async () => {
    vi.mocked(fetchSkuStockWithRetryUtil).mockRejectedValue(new Error("network"));
    await runGroupSliceLeftoverProductPages({
      konkName: "partymall",
      sliceDate,
      leftovers: [{ _id: { toString: () => "s1" }, productId: "partymall-1" }],
      writeMinusOne: false,
    });
    expect(upsertDayPoint).not.toHaveBeenCalled();
  });
});
