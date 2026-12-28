import { beforeEach, describe, expect, it, vi } from "vitest";
import { BrowserOriginBlockedError } from "../../../browser/utils/browserOriginBlockedError.js";
import { PromUaRateLimitedError } from "../../../browser/promua/promua-rate-limited-error/promUaRateLimitedError.js";

vi.mock("../../../skus/models/Sku.js", () => ({
  Sku: { find: vi.fn() },
}));
vi.mock("../../../sku-slices/utils/fetchGroupSliceCardsWithRetry.js", () => ({
  fetchGroupSliceCardsWithRetry: vi.fn(),
}));
vi.mock("../../../sku-slices/utils/fillSkugrFromGroupSliceCards.js", () => ({
  fillSkugrFromGroupSliceCards: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../../../sku-slices/utils/loadKonkSkugrsForGroupSlice.js", () => ({
  loadKonkSkugrsForGroupSlice: vi.fn(),
}));
vi.mock("../../../sku-slices/utils/runGroupSliceLeftoverProductPages.js", () => ({
  runGroupSliceLeftoverProductPages: vi.fn(),
}));
vi.mock("../../../sku-slices/utils/skuSliceMonthStore.js", () => ({
  upsertDayPoint: vi.fn(),
  loadDayPointsForProductIds: vi.fn(),
}));
vi.mock("../../../sku-slices/utils/delayBetweenGroupSliceUnits.js", () => ({
  delayBetweenGroupSliceUnits: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../../../../logging/logModuleError.js", () => ({
  logModuleInfo: vi.fn(),
  logModuleWarn: vi.fn(),
  logModuleError: vi.fn(),
}));

import { Sku } from "../../../skus/models/Sku.js";
import { fetchGroupSliceCardsWithRetry } from "../../../sku-slices/utils/fetchGroupSliceCardsWithRetry.js";
import { fillSkugrFromGroupSliceCards } from "../../../sku-slices/utils/fillSkugrFromGroupSliceCards.js";
import { loadKonkSkugrsForGroupSlice } from "../../../sku-slices/utils/loadKonkSkugrsForGroupSlice.js";
import { runGroupSliceLeftoverProductPages } from "../../../sku-slices/utils/runGroupSliceLeftoverProductPages.js";
import {
  loadDayPointsForProductIds,
  upsertDayPoint,
} from "../../../sku-slices/utils/skuSliceMonthStore.js";
import { delayBetweenGroupSliceUnits } from "../../../sku-slices/utils/delayBetweenGroupSliceUnits.js";
import { runCompensatingGroupSliceForKonk } from "../runCompensatingGroupSliceForKonk.js";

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

describe("runCompensatingGroupSliceForKonk", () => {
  const sliceDate = new Date("2026-12-27T00:00:00.000Z");

  const dayPoints: Record<string, { stock: number; price: number }> = {};

  beforeEach(() => {
    vi.clearAllMocks();
    for (const key of Object.keys(dayPoints)) {
      delete dayPoints[key];
    }
    vi.mocked(upsertDayPoint).mockImplementation(async (_konk, productId, _date, item) => {
      dayPoints[productId] = { stock: item.stock, price: item.price };
    });
    vi.mocked(loadDayPointsForProductIds).mockImplementation(async (_konk, productIds) => {
      const out: Record<string, { stock: number; price: number }> = {};
      for (const productId of productIds) {
        if (dayPoints[productId]) {
          out[productId] = dayPoints[productId]!;
        }
      }
      return out;
    });
    vi.mocked(runGroupSliceLeftoverProductPages).mockResolvedValue({
      abortReason: null,
      refetched: 0,
      updated: 0,
    });
  });

  it("returns zeros when invalid list is empty", async () => {
    const result = await runCompensatingGroupSliceForKonk({
      konkName: "partymall",
      sliceDate,
      invalidProductIds: [],
    });
    expect(result).toEqual({ refetched: 0, updated: 0, updatedProductIds: [], failedGroups: [] });
    expect(Sku.find).not.toHaveBeenCalled();
  });

  it("crawls only groups that contain invalid sku and updates non -1/-1", async () => {
    vi.mocked(Sku.find).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi
          .fn()
          .mockResolvedValue([{ _id: { toString: () => "sid1" }, productId: "partymall-1064" }]),
      }),
    } as never);
    vi.mocked(loadKonkSkugrsForGroupSlice).mockResolvedValue([
      {
        _id: { toString: () => "g1" },
        url: "https://partymall.ua/g1",
        skus: [{ toString: () => "sid1" }],
      },
      {
        _id: { toString: () => "g2" },
        url: "https://partymall.ua/g2",
        skus: [{ toString: () => "other" }],
      },
    ] as never);
    vi.mocked(fetchGroupSliceCardsWithRetry).mockResolvedValue([card("1064", 4, 171.6)]);

    const result = await runCompensatingGroupSliceForKonk({
      konkName: "partymall",
      sliceDate,
      invalidProductIds: ["partymall-1064"],
    });

    expect(fetchGroupSliceCardsWithRetry).toHaveBeenCalledTimes(1);
    expect(fetchGroupSliceCardsWithRetry).toHaveBeenCalledWith(
      "partymall",
      "https://partymall.ua/g1",
    );
    expect(fillSkugrFromGroupSliceCards).toHaveBeenCalledTimes(1);
    expect(upsertDayPoint).toHaveBeenCalledWith("partymall", "partymall-1064", sliceDate, {
      stock: 4,
      price: 171.6,
    });
    expect(result).toEqual({
      refetched: 1,
      updated: 1,
      updatedProductIds: ["partymall-1064"],
      failedGroups: [],
    });
  });

  it("does not write listing -1/-1 and sends missing listing sku to product page", async () => {
    vi.mocked(Sku.find).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([
          { _id: { toString: () => "sid1" }, productId: "partymall-1" },
          { _id: { toString: () => "sid2" }, productId: "partymall-2" },
        ]),
      }),
    } as never);
    vi.mocked(loadKonkSkugrsForGroupSlice).mockResolvedValue([
      {
        _id: { toString: () => "g1" },
        url: "https://partymall.ua/g1",
        skus: [{ toString: () => "sid1" }, { toString: () => "sid2" }],
      },
    ] as never);
    vi.mocked(fetchGroupSliceCardsWithRetry).mockResolvedValue([card("1", -1, -1)]);
    vi.mocked(runGroupSliceLeftoverProductPages).mockImplementation(async (args) => {
      args.onUpdated?.("partymall-2");
      return { abortReason: null, refetched: 2, updated: 1 };
    });

    const result = await runCompensatingGroupSliceForKonk({
      konkName: "partymall",
      sliceDate,
      invalidProductIds: ["partymall-1", "partymall-2"],
    });

    expect(upsertDayPoint).not.toHaveBeenCalled();
    expect(runGroupSliceLeftoverProductPages).toHaveBeenCalledWith(
      expect.objectContaining({
        leftovers: [
          expect.objectContaining({ productId: "partymall-1" }),
          expect.objectContaining({ productId: "partymall-2" }),
        ],
        writeMinusOne: false,
      }),
    );
    expect(result.updated).toBe(1);
    expect(result.refetched).toBe(2);
    expect(result.updatedProductIds).toEqual(["partymall-2"]);
  });

  it("rethrows ORIGIN_BLOCKED", async () => {
    vi.mocked(Sku.find).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi
          .fn()
          .mockResolvedValue([{ _id: { toString: () => "sid1" }, productId: "partymall-1" }]),
      }),
    } as never);
    vi.mocked(loadKonkSkugrsForGroupSlice).mockResolvedValue([
      {
        _id: { toString: () => "g1" },
        url: "https://partymall.ua/g1",
        skus: [{ toString: () => "sid1" }],
      },
    ] as never);
    vi.mocked(fetchGroupSliceCardsWithRetry).mockRejectedValue(
      new BrowserOriginBlockedError("blocked", { httpStatus: 521 }),
    );

    await expect(
      runCompensatingGroupSliceForKonk({
        konkName: "partymall",
        sliceDate,
        invalidProductIds: ["partymall-1"],
      }),
    ).rejects.toBeInstanceOf(BrowserOriginBlockedError);
  });

  it("writes invalid listing hit before crawling the next group", async () => {
    const order: string[] = [];
    vi.mocked(Sku.find).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([
          { _id: { toString: () => "sid1" }, productId: "partymall-1" },
          { _id: { toString: () => "sid2" }, productId: "partymall-2" },
        ]),
      }),
    } as never);
    vi.mocked(loadKonkSkugrsForGroupSlice).mockResolvedValue([
      {
        _id: { toString: () => "g1" },
        url: "https://partymall.ua/g1",
        skus: [{ toString: () => "sid1" }],
      },
      {
        _id: { toString: () => "g2" },
        url: "https://partymall.ua/g2",
        skus: [{ toString: () => "sid2" }],
      },
    ] as never);
    vi.mocked(fetchGroupSliceCardsWithRetry).mockImplementation(async (_konk, url) => {
      order.push(`fetch:${url}`);
      if (url.endsWith("/g1")) {
        return [card("1", 1, 10)];
      }
      return [card("2", 2, 20)];
    });
    vi.mocked(upsertDayPoint).mockImplementation(async (_konk, productId, _date, item) => {
      order.push(`write:${productId}`);
      dayPoints[productId] = { stock: item.stock, price: item.price };
    });

    await runCompensatingGroupSliceForKonk({
      konkName: "partymall",
      sliceDate,
      invalidProductIds: ["partymall-1", "partymall-2"],
    });

    expect(order).toEqual([
      "fetch:https://partymall.ua/g1",
      "write:partymall-1",
      "fetch:https://partymall.ua/g2",
      "write:partymall-2",
    ]);
  });

  it("delays between crawled groups", async () => {
    vi.mocked(Sku.find).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([
          { _id: { toString: () => "sid1" }, productId: "partymall-1" },
          { _id: { toString: () => "sid2" }, productId: "partymall-2" },
        ]),
      }),
    } as never);
    vi.mocked(loadKonkSkugrsForGroupSlice).mockResolvedValue([
      {
        _id: { toString: () => "g1" },
        url: "https://partymall.ua/g1",
        skus: [{ toString: () => "sid1" }],
      },
      {
        _id: { toString: () => "g2" },
        url: "https://partymall.ua/g2",
        skus: [{ toString: () => "sid2" }],
      },
    ] as never);
    vi.mocked(fetchGroupSliceCardsWithRetry)
      .mockResolvedValueOnce([card("1", 1, 10)])
      .mockResolvedValueOnce([card("2", 2, 20)]);

    await runCompensatingGroupSliceForKonk({
      konkName: "partymall",
      sliceDate,
      invalidProductIds: ["partymall-1", "partymall-2"],
    });
    expect(delayBetweenGroupSliceUnits).toHaveBeenCalledTimes(1);
  });

  it("returns zeros when invalid keys have no sku entities", async () => {
    vi.mocked(Sku.find).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([]),
      }),
    } as never);
    const result = await runCompensatingGroupSliceForKonk({
      konkName: "partymall",
      sliceDate,
      invalidProductIds: ["partymall-missing"],
    });
    expect(result.updated).toBe(0);
    expect(result.failedGroups).toEqual([]);
    expect(fetchGroupSliceCardsWithRetry).not.toHaveBeenCalled();
  });

  it("collects failed groups and leftover-refetches sku after listing error", async () => {
    vi.mocked(Sku.find).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi
          .fn()
          .mockResolvedValue([{ _id: { toString: () => "sid1" }, productId: "partymall-1" }]),
      }),
    } as never);
    vi.mocked(loadKonkSkugrsForGroupSlice).mockResolvedValue([
      {
        _id: { toString: () => "g1" },
        url: "https://partymall.ua/g1",
        skus: [{ toString: () => "sid1" }],
      },
    ] as never);
    vi.mocked(fetchGroupSliceCardsWithRetry).mockRejectedValue(new Error("network"));

    const result = await runCompensatingGroupSliceForKonk({
      konkName: "partymall",
      sliceDate,
      invalidProductIds: ["partymall-1"],
    });
    expect(result.failedGroups).toEqual([{ skugrId: "g1", url: "https://partymall.ua/g1" }]);
    expect(runGroupSliceLeftoverProductPages).toHaveBeenCalled();
  });

  it("skips empty group url, rethrows rate limit, writes stock 0, throws leftover abort", async () => {
    vi.mocked(Sku.find).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([
          { _id: { toString: () => "sid1" }, productId: "partymall-1" },
          { _id: { toString: () => "sid2" }, productId: "" },
        ]),
      }),
    } as never);
    vi.mocked(loadKonkSkugrsForGroupSlice).mockResolvedValue([
      {
        _id: { toString: () => "g-empty" },
        url: "  ",
        skus: [{ toString: () => "sid1" }],
      },
      {
        _id: { toString: () => "g1" },
        url: "https://partymall.ua/g1",
        skus: [{ toString: () => "sid1" }],
      },
    ] as never);
    vi.mocked(fetchGroupSliceCardsWithRetry).mockResolvedValue([card("1", 0, 170.04)]);

    const result = await runCompensatingGroupSliceForKonk({
      konkName: "partymall",
      sliceDate,
      invalidProductIds: ["partymall-1"],
    });
    expect(fetchGroupSliceCardsWithRetry).toHaveBeenCalledTimes(1);
    expect(result.failedGroups).toEqual([{ skugrId: "g-empty", url: "" }]);
    expect(upsertDayPoint).toHaveBeenCalledWith("partymall", "partymall-1", sliceDate, {
      stock: 0,
      price: 170.04,
    });
    expect(result.updated).toBe(1);

    vi.mocked(fetchGroupSliceCardsWithRetry).mockRejectedValue(new PromUaRateLimitedError("429"));
    await expect(
      runCompensatingGroupSliceForKonk({
        konkName: "partymall",
        sliceDate,
        invalidProductIds: ["partymall-1"],
      }),
    ).rejects.toBeInstanceOf(PromUaRateLimitedError);

    for (const key of Object.keys(dayPoints)) {
      delete dayPoints[key];
    }
    vi.mocked(fetchGroupSliceCardsWithRetry).mockResolvedValue([]);
    vi.mocked(runGroupSliceLeftoverProductPages).mockResolvedValue({
      abortReason: "origin_blocked",
      refetched: 0,
      updated: 0,
    });
    await expect(
      runCompensatingGroupSliceForKonk({
        konkName: "partymall",
        sliceDate,
        invalidProductIds: ["partymall-1"],
      }),
    ).rejects.toThrow("compensating leftover aborted: origin_blocked");
  });

  it("throws AbortError when signal is aborted", async () => {
    vi.mocked(Sku.find).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi
          .fn()
          .mockResolvedValue([{ _id: { toString: () => "sid1" }, productId: "partymall-1" }]),
      }),
    } as never);
    vi.mocked(loadKonkSkugrsForGroupSlice).mockResolvedValue([
      {
        _id: { toString: () => "g1" },
        url: "https://partymall.ua/g1",
        skus: [{ toString: () => "sid1" }],
      },
    ] as never);
    const controller = new AbortController();
    controller.abort();
    await expect(
      runCompensatingGroupSliceForKonk({
        konkName: "partymall",
        sliceDate,
        invalidProductIds: ["partymall-1"],
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({ name: "AbortError" });
  });
});
