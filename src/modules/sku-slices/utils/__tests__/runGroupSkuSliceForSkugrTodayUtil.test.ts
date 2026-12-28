import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { BrowserOriginBlockedError } from "../../../browser/utils/browserOriginBlockedError.js";
import { PromUaRateLimitedError } from "../../../browser/promua/promua-rate-limited-error/promUaRateLimitedError.js";

vi.mock("../fetchGroupSliceCardsWithRetry.js", () => ({
  fetchGroupSliceCardsWithRetry: vi.fn(),
}));
vi.mock("../runGroupSliceLeftoverProductPages.js", () => ({
  runGroupSliceLeftoverProductPages: vi.fn(),
}));
vi.mock("../skuSliceMonthStore.js", () => ({
  upsertDayPoint: vi.fn(),
  loadDayPointsForProductIds: vi.fn(),
}));

import { fetchGroupSliceCardsWithRetry } from "../fetchGroupSliceCardsWithRetry.js";
import { runGroupSliceLeftoverProductPages } from "../runGroupSliceLeftoverProductPages.js";
import { loadDayPointsForProductIds, upsertDayPoint } from "../skuSliceMonthStore.js";
import { Sku } from "../../../skus/models/Sku.js";
import { Skugr } from "../../../skugrs/models/Skugr.js";
import { runGroupSkuSliceForSkugrTodayUtil } from "../runGroupSkuSliceForSkugrTodayUtil.js";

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

describe("runGroupSkuSliceForSkugrTodayUtil", () => {
  const sliceDate = new Date("2026-12-27T00:00:00.000Z");

  const dayPoints: Record<string, { stock: number; price: number }> = {};

  beforeEach(async () => {
    await Sku.deleteMany({});
    await Skugr.deleteMany({});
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

  it("writes listing hits, fills group, leftovers go to product pages", async () => {
    const skuHit = await Sku.create({
      konkName: "partymall",
      prodName: "pd",
      productId: "partymall-1064",
      title: "Hit",
      url: "https://partymall.ua/hit",
    });
    const skuMiss = await Sku.create({
      konkName: "partymall",
      prodName: "pd",
      productId: "partymall-x",
      title: "Miss",
      url: "https://partymall.ua/miss",
    });
    const skugr = await Skugr.create({
      konkName: "partymall",
      prodName: "pd",
      title: "G",
      url: "https://partymall.ua/g",
      skus: [skuHit._id, skuMiss._id],
    });
    vi.mocked(fetchGroupSliceCardsWithRetry).mockResolvedValue([card("1064", 4, 171.6)]);

    const counters = { count: 0, invalid: 0, errors: 0 };
    await runGroupSkuSliceForSkugrTodayUtil({
      konkName: "partymall",
      sliceDate,
      skugrId: skugr._id.toString(),
      groupUrl: "https://partymall.ua/g",
      withPid: [{ productId: "partymall-1064" }, { productId: "partymall-x" }],
      counters,
    });

    expect(upsertDayPoint).toHaveBeenCalledWith("partymall", "partymall-1064", sliceDate, {
      stock: 4,
      price: 171.6,
    });
    expect(runGroupSliceLeftoverProductPages).toHaveBeenCalledWith(
      expect.objectContaining({
        leftovers: [expect.objectContaining({ productId: "partymall-x" })],
        writeMinusOne: true,
      }),
    );
    expect(counters).toEqual({ count: 1, invalid: 0, errors: 0 });
  });

  it("counts listing abort plus remaining skus on ORIGIN_BLOCKED", async () => {
    const skugr = await Skugr.create({
      konkName: "partymall",
      prodName: "pd",
      title: "G",
      url: "https://partymall.ua/g",
      skus: [],
    });
    vi.mocked(fetchGroupSliceCardsWithRetry).mockRejectedValue(
      new BrowserOriginBlockedError("blocked", { httpStatus: 522 }),
    );
    const counters = { count: 0, invalid: 0, errors: 0 };
    await runGroupSkuSliceForSkugrTodayUtil({
      konkName: "partymall",
      sliceDate,
      skugrId: skugr._id.toString(),
      groupUrl: "https://partymall.ua/g",
      withPid: [{ productId: "partymall-1" }, { productId: "partymall-2" }],
      counters,
    });
    expect(upsertDayPoint).not.toHaveBeenCalled();
    expect(runGroupSliceLeftoverProductPages).not.toHaveBeenCalled();
    expect(counters.errors).toBe(3);
  });

  it("sends existing group sku to leftover product pages when url is empty", async () => {
    const sku = await Sku.create({
      konkName: "partymall",
      prodName: "pd",
      productId: "partymall-1",
      title: "T",
      url: "https://partymall.ua/p1",
    });
    const skugr = await Skugr.create({
      konkName: "partymall",
      prodName: "pd",
      title: "G",
      url: "https://partymall.ua/g",
      skus: [sku._id],
    });
    const counters = { count: 0, invalid: 0, errors: 0 };
    await runGroupSkuSliceForSkugrTodayUtil({
      konkName: "partymall",
      sliceDate,
      skugrId: skugr._id.toString(),
      groupUrl: "  ",
      withPid: [{ productId: "partymall-1" }],
      counters,
    });
    expect(fetchGroupSliceCardsWithRetry).not.toHaveBeenCalled();
    expect(counters.errors).toBe(1);
    expect(runGroupSliceLeftoverProductPages).toHaveBeenCalledWith(
      expect.objectContaining({
        leftovers: [expect.objectContaining({ productId: "partymall-1" })],
      }),
    );
  });

  it("continues leftover after listing fail and aborts leftover on rate limit", async () => {
    const sku = await Sku.create({
      konkName: "partymall",
      prodName: "pd",
      productId: "partymall-1",
      title: "T",
      url: "https://partymall.ua/p1",
    });
    const skugr = await Skugr.create({
      konkName: "partymall",
      prodName: "pd",
      title: "G",
      url: "https://partymall.ua/g",
      skus: [sku._id],
    });
    vi.mocked(fetchGroupSliceCardsWithRetry).mockRejectedValueOnce(new Error("network"));
    const failCounters = { count: 0, invalid: 0, errors: 0 };
    await runGroupSkuSliceForSkugrTodayUtil({
      konkName: "partymall",
      sliceDate,
      skugrId: skugr._id.toString(),
      groupUrl: "https://partymall.ua/g",
      withPid: [{ productId: "partymall-1" }],
      counters: failCounters,
    });
    expect(failCounters.errors).toBe(1);
    expect(runGroupSliceLeftoverProductPages).toHaveBeenCalled();

    vi.mocked(fetchGroupSliceCardsWithRetry).mockRejectedValueOnce(
      new PromUaRateLimitedError("429"),
    );
    const rateCounters = { count: 0, invalid: 0, errors: 0 };
    await runGroupSkuSliceForSkugrTodayUtil({
      konkName: "partymall",
      sliceDate,
      skugrId: skugr._id.toString(),
      groupUrl: "https://partymall.ua/g",
      withPid: [{ productId: "partymall-1" }, { productId: "partymall-2" }],
      counters: rateCounters,
    });
    expect(rateCounters.errors).toBe(3);
  });

  it("throws AbortError when signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      runGroupSkuSliceForSkugrTodayUtil({
        konkName: "partymall",
        sliceDate,
        skugrId: new Types.ObjectId().toString(),
        groupUrl: "https://partymall.ua/g",
        withPid: [{ productId: "partymall-1" }],
        counters: { count: 0, invalid: 0, errors: 0 },
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({ name: "AbortError" });
  });

  it("reports progress after listing sku", async () => {
    const sku = await Sku.create({
      konkName: "partymall",
      prodName: "pd",
      productId: "partymall-1",
      title: "T",
      url: "https://partymall.ua/p1",
    });
    const skugr = await Skugr.create({
      konkName: "partymall",
      prodName: "pd",
      title: "G",
      url: "https://partymall.ua/g",
      skus: [sku._id],
    });
    vi.mocked(fetchGroupSliceCardsWithRetry).mockResolvedValue([card("1", 1, 10)]);
    const onProgress = vi.fn();
    await runGroupSkuSliceForSkugrTodayUtil({
      konkName: "partymall",
      sliceDate,
      skugrId: skugr._id.toString(),
      groupUrl: "https://partymall.ua/g",
      withPid: [{ productId: "partymall-1" }],
      counters: { count: 0, invalid: 0, errors: 0 },
      onProgress,
    });
    expect(onProgress).toHaveBeenCalledWith(0, 1, "Starting skugr group listing scrape");
    expect(onProgress).toHaveBeenCalledWith(1, 1, "SKU 1/1");
  });

  it("aborts leftover product pages and recounts listing points", async () => {
    const skuHit = await Sku.create({
      konkName: "partymall",
      prodName: "pd",
      productId: "partymall-1064",
      title: "Hit",
      url: "https://partymall.ua/hit",
    });
    const skuMiss = await Sku.create({
      konkName: "partymall",
      prodName: "pd",
      productId: "partymall-x",
      title: "Miss",
      url: "https://partymall.ua/miss",
    });
    const skugr = await Skugr.create({
      konkName: "partymall",
      prodName: "pd",
      title: "G",
      url: "https://partymall.ua/g",
      skus: [skuHit._id, skuMiss._id],
    });
    vi.mocked(fetchGroupSliceCardsWithRetry).mockResolvedValue([card("1064", 4, 171.6)]);
    vi.mocked(runGroupSliceLeftoverProductPages).mockResolvedValue({
      abortReason: "origin_blocked",
      refetched: 0,
      updated: 0,
    });
    const counters = { count: 0, invalid: 0, errors: 0 };
    await runGroupSkuSliceForSkugrTodayUtil({
      konkName: "partymall",
      sliceDate,
      skugrId: skugr._id.toString(),
      groupUrl: "https://partymall.ua/g",
      withPid: [{ productId: "partymall-1064" }, { productId: "partymall-x" }],
      counters,
    });
    expect(counters.count).toBe(1);
    expect(runGroupSliceLeftoverProductPages).toHaveBeenCalled();
  });

  it("creates missing sku from listing and writes its point the same run", async () => {
    const skugr = await Skugr.create({
      konkName: "partymall",
      prodName: "pd",
      title: "G",
      url: "https://partymall.ua/g",
      skus: [],
    });
    vi.mocked(fetchGroupSliceCardsWithRetry).mockResolvedValue([card("1064", 4, 171.6)]);
    const counters = { count: 0, invalid: 0, errors: 0 };
    await runGroupSkuSliceForSkugrTodayUtil({
      konkName: "partymall",
      sliceDate,
      skugrId: skugr._id.toString(),
      groupUrl: "https://partymall.ua/g",
      withPid: [],
      counters,
    });
    const sku = await Sku.findOne({ productId: "partymall-1064" }).lean();
    expect(sku).toMatchObject({
      title: "T",
      url: "https://partymall.ua/1064",
      imageUrl: "https://partymall.ua/i.webp",
    });
    const updated = await Skugr.findById(skugr._id).lean();
    expect(updated?.skus.map((id) => id.toString())).toContain(sku!._id.toString());
    expect(upsertDayPoint).toHaveBeenCalledWith("partymall", "partymall-1064", sliceDate, {
      stock: 4,
      price: 171.6,
    });
    expect(counters.count).toBe(1);
  });
});
