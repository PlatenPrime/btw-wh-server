import { beforeEach, describe, expect, it, vi } from "vitest";
import { BrowserOriginBlockedError } from "../../../browser/utils/browserOriginBlockedError.js";
import { PromUaRateLimitedError } from "../../../browser/promua/promua-rate-limited-error/promUaRateLimitedError.js";

vi.mock("../fetchGroupSliceCardsWithRetry.js", () => ({
  fetchGroupSliceCardsWithRetry: vi.fn(),
}));
vi.mock("../fillSkugrFromGroupSliceCards.js", () => ({
  fillSkugrFromGroupSliceCards: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../loadKonkSkugrsForGroupSlice.js", () => ({
  loadKonkSkugrsForGroupSlice: vi.fn(),
}));
vi.mock("../loadKonkSkusForSlice.js", () => ({
  loadKonkSkusForSlice: vi.fn(),
}));
vi.mock("../runGroupSliceLeftoverProductPages.js", () => ({
  runGroupSliceLeftoverProductPages: vi.fn(),
}));
vi.mock("../skuSliceMonthStore.js", () => ({
  upsertDayPoint: vi.fn(),
}));
vi.mock("../delayBetweenGroupSliceUnits.js", () => ({
  delayBetweenGroupSliceUnits: vi.fn().mockResolvedValue(undefined),
}));

import { fetchGroupSliceCardsWithRetry } from "../fetchGroupSliceCardsWithRetry.js";
import { fillSkugrFromGroupSliceCards } from "../fillSkugrFromGroupSliceCards.js";
import { loadKonkSkugrsForGroupSlice } from "../loadKonkSkugrsForGroupSlice.js";
import { loadKonkSkusForSlice } from "../loadKonkSkusForSlice.js";
import { runGroupSliceLeftoverProductPages } from "../runGroupSliceLeftoverProductPages.js";
import { upsertDayPoint } from "../skuSliceMonthStore.js";
import { delayBetweenGroupSliceUnits } from "../delayBetweenGroupSliceUnits.js";
import { runGroupSkuSliceForKonkUtil } from "../runGroupSkuSliceForKonkUtil.js";

function card(productId: string, stock: number, price: number) {
  return {
    productId,
    title: "T",
    url: `https://partymall.ua/${productId}`,
    imageUrl: "https://partymall.ua/i.webp",
    stock,
    price,
  };
}

describe("runGroupSkuSliceForKonkUtil", () => {
  const sliceDate = new Date("2026-12-27T00:00:00.000Z");

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(upsertDayPoint).mockResolvedValue(undefined);
    vi.mocked(runGroupSliceLeftoverProductPages).mockResolvedValue({
      abortReason: null,
      refetched: 0,
      updated: 0,
    });
  });

  it("writes listing hits, fills groups, leftovers go to product pages", async () => {
    vi.mocked(loadKonkSkugrsForGroupSlice).mockResolvedValue([
      { _id: { toString: () => "g1" }, url: "https://partymall.ua/g1" },
      { _id: { toString: () => "g2" }, url: "https://partymall.ua/g2" },
    ] as never);
    vi.mocked(fetchGroupSliceCardsWithRetry)
      .mockResolvedValueOnce([card("1064", 4, 171.6)])
      .mockResolvedValueOnce([card("99", 0, 170.04)]);
    vi.mocked(loadKonkSkusForSlice).mockResolvedValue([
      { _id: { toString: () => "s1" }, productId: "partymall-1064", url: "u1" },
      { _id: { toString: () => "s2" }, productId: "partymall-99", url: "u2" },
      { _id: { toString: () => "s3" }, productId: "partymall-missing", url: "u3" },
    ]);

    const counters = { count: 0, invalid: 0, errors: 0 };
    const outcome = await runGroupSkuSliceForKonkUtil({
      konkName: "partymall",
      sliceDate,
      counters,
    });

    expect(outcome.abortReason).toBeNull();
    expect(fillSkugrFromGroupSliceCards).toHaveBeenCalledTimes(2);
    expect(delayBetweenGroupSliceUnits).toHaveBeenCalledTimes(1);
    expect(upsertDayPoint).toHaveBeenCalledWith("partymall", "partymall-1064", sliceDate, {
      stock: 4,
      price: 171.6,
    });
    expect(runGroupSliceLeftoverProductPages).toHaveBeenCalledWith(
      expect.objectContaining({
        leftovers: [expect.objectContaining({ productId: "partymall-missing" })],
        writeMinusOne: true,
      }),
    );
    expect(outcome.catalogTotal).toBe(3);
  });

  it("collects failed groups after listing errors and empty url", async () => {
    vi.mocked(loadKonkSkugrsForGroupSlice).mockResolvedValue([
      { _id: { toString: () => "g1" }, url: "https://partymall.ua/g1" },
      { _id: { toString: () => "g2" }, url: "" },
    ] as never);
    vi.mocked(fetchGroupSliceCardsWithRetry).mockRejectedValue(new Error("network"));
    vi.mocked(loadKonkSkusForSlice).mockResolvedValue([
      { _id: { toString: () => "s1" }, productId: "partymall-1", url: "u" },
    ]);

    const counters = { count: 0, invalid: 0, errors: 0 };
    const outcome = await runGroupSkuSliceForKonkUtil({
      konkName: "partymall",
      sliceDate,
      counters,
    });
    expect(outcome.failedGroups).toEqual([
      { skugrId: "g1", url: "https://partymall.ua/g1" },
      { skugrId: "g2", url: "" },
    ]);
    expect(counters.errors).toBe(2);
    expect(runGroupSliceLeftoverProductPages).toHaveBeenCalled();
  });

  it("aborts remaining groups on ORIGIN_BLOCKED and skips leftover writes", async () => {
    vi.mocked(loadKonkSkugrsForGroupSlice).mockResolvedValue([
      { _id: { toString: () => "g1" }, url: "https://partymall.ua/g1" },
      { _id: { toString: () => "g2" }, url: "https://partymall.ua/g2" },
    ] as never);
    vi.mocked(fetchGroupSliceCardsWithRetry)
      .mockResolvedValueOnce([card("1064", 4, 171.6)])
      .mockRejectedValueOnce(new BrowserOriginBlockedError("blocked", { httpStatus: 520 }));
    vi.mocked(loadKonkSkusForSlice).mockResolvedValue([
      { _id: { toString: () => "s1" }, productId: "partymall-1064" },
      { _id: { toString: () => "s2" }, productId: "partymall-later" },
    ]);

    const counters = { count: 0, invalid: 0, errors: 0 };
    const outcome = await runGroupSkuSliceForKonkUtil({
      konkName: "partymall",
      sliceDate,
      counters,
    });
    expect(outcome.abortReason).toBe("origin_blocked");
    expect(runGroupSliceLeftoverProductPages).not.toHaveBeenCalled();
    expect(counters.errors).toBe(1);
    expect(counters.count).toBe(1);
  });

  it("aborts on rate_limited", async () => {
    vi.mocked(loadKonkSkugrsForGroupSlice).mockResolvedValue([
      { _id: { toString: () => "g1" }, url: "https://partymall.ua/g1" },
    ] as never);
    vi.mocked(fetchGroupSliceCardsWithRetry).mockRejectedValue(new PromUaRateLimitedError("429"));
    vi.mocked(loadKonkSkusForSlice).mockResolvedValue([
      { _id: { toString: () => "s1" }, productId: "partymall-1" },
    ]);
    const counters = { count: 0, invalid: 0, errors: 0 };
    const outcome = await runGroupSkuSliceForKonkUtil({
      konkName: "partymall",
      sliceDate,
      counters,
    });
    expect(outcome.abortReason).toBe("rate_limited");
  });

  it("forwards leftover abort after listings", async () => {
    vi.mocked(loadKonkSkugrsForGroupSlice).mockResolvedValue([
      { _id: { toString: () => "g1" }, url: "https://partymall.ua/g1" },
    ] as never);
    vi.mocked(fetchGroupSliceCardsWithRetry).mockResolvedValue([card("1064", 4, 171.6)]);
    vi.mocked(loadKonkSkusForSlice).mockResolvedValue([
      { _id: { toString: () => "s1" }, productId: "partymall-1064" },
      { _id: { toString: () => "s2" }, productId: "partymall-missing" },
    ]);
    vi.mocked(runGroupSliceLeftoverProductPages).mockResolvedValue({
      abortReason: "origin_blocked",
      refetched: 0,
      updated: 0,
    });
    const counters = { count: 0, invalid: 0, errors: 0 };
    const outcome = await runGroupSkuSliceForKonkUtil({
      konkName: "partymall",
      sliceDate,
      counters,
    });
    expect(outcome.abortReason).toBe("origin_blocked");
  });

  it("counts listing -1 as invalid", async () => {
    vi.mocked(loadKonkSkugrsForGroupSlice).mockResolvedValue([
      { _id: { toString: () => "g1" }, url: "https://partymall.ua/g1" },
    ] as never);
    vi.mocked(fetchGroupSliceCardsWithRetry).mockResolvedValue([card("1", -1, -1)]);
    vi.mocked(loadKonkSkusForSlice).mockResolvedValue([
      { _id: { toString: () => "s1" }, productId: "partymall-1" },
    ]);
    const counters = { count: 0, invalid: 0, errors: 0 };
    await runGroupSkuSliceForKonkUtil({
      konkName: "partymall",
      sliceDate,
      counters,
    });
    expect(counters.invalid).toBe(1);
    expect(runGroupSliceLeftoverProductPages).toHaveBeenCalledWith(
      expect.objectContaining({ leftovers: [] }),
    );
  });
});
