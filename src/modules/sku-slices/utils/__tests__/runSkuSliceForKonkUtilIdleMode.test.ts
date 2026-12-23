import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toSliceDate } from "../../../../utils/sliceDate.js";
import { runSkuSliceForKonkUtil } from "../runSkuSliceForKonkUtil.js";

vi.mock("../../../skus/models/Sku.js", () => ({
  Sku: {
    find: vi.fn(),
  },
}));
vi.mock("../../../skugrs/models/Skugr.js", () => ({
  Skugr: {
    find: vi.fn(),
  },
}));
vi.mock("../../../skus/utils/getSkuStockDataUtil.js", () => ({
  getSkuStockDataUtil: vi.fn(),
  UNSUPPORTED_KONK_CODE: "UNSUPPORTED_KONK",
}));
vi.mock("../skuSliceMonthStore.js", () => ({
  loadDayPointsForProductIds: vi.fn(),
  upsertDayPoint: vi.fn(),
}));
vi.mock("../skuSliceDayMetaStore.js", () => ({
  ensureSkuSliceDayMeta: vi.fn(),
  upsertSkuSliceDayMeta: vi.fn(),
}));
vi.mock("../../../browser/utils/impitGet.js", () => ({
  resetImpitClientCache: vi.fn(),
}));
vi.mock("../../../../utils/delay.js", () => ({
  delay: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../../../browser/promua/promuaIdleMode.js", () => ({
  PROMUA_IDLE_MODE: true,
  isPromUaIdleSliceKonk: (konkName: string) =>
    ["balun", "dojdevik"].includes(konkName.trim().toLowerCase()),
}));
vi.mock("../filterSlicedSkusForRotation.js", () => ({
  filterSlicedSkusForRotation: vi.fn(
    <T extends { _id: { toString(): string }; productId?: string }>(skus: T[]) => ({
      skus,
      rotation: null,
    }),
  ),
}));
vi.mock("../loadSlicedSkusForKonk.js", () => ({
  loadSlicedSkusForKonk: vi.fn(),
}));

import { getSkuStockDataUtil } from "../../../skus/utils/getSkuStockDataUtil.js";
import { delay } from "../../../../utils/delay.js";
import { loadSlicedSkusForKonk } from "../loadSlicedSkusForKonk.js";
import { loadDayPointsForProductIds, upsertDayPoint } from "../skuSliceMonthStore.js";
import { ensureSkuSliceDayMeta, upsertSkuSliceDayMeta } from "../skuSliceDayMetaStore.js";

describe("runSkuSliceForKonkUtil — PROMUA_IDLE_MODE", () => {
  const sliceDate = toSliceDate(new Date("2025-03-01T12:00:00.000Z"));

  beforeEach(() => {
    vi.mocked(ensureSkuSliceDayMeta).mockResolvedValue(undefined);
    vi.mocked(upsertSkuSliceDayMeta).mockResolvedValue({} as never);
    vi.mocked(upsertDayPoint).mockResolvedValue(undefined);
    vi.mocked(loadDayPointsForProductIds).mockResolvedValue({});
    vi.mocked(loadSlicedSkusForKonk).mockResolvedValue([
      { _id: { toString: () => "id1" }, productId: "balun-1" },
      { _id: { toString: () => "id2" }, productId: "balun-2" },
      { _id: { toString: () => "id3" }, productId: "balun-3" },
    ] as never);
    vi.mocked(getSkuStockDataUtil).mockResolvedValue({ stock: -1, price: -1 });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("writes -1/-1 for pending Prom SKUs without scrape pace", async () => {
    const result = await runSkuSliceForKonkUtil("balun", new Date("2025-03-01T12:00:00.000Z"));

    expect(result).toEqual({
      saved: true,
      count: 0,
      total: 3,
      invalid: 3,
      errors: 0,
    });
    expect(loadDayPointsForProductIds).toHaveBeenCalledWith(
      "balun",
      ["balun-1", "balun-2", "balun-3"],
      sliceDate,
    );
    expect(getSkuStockDataUtil).toHaveBeenCalledTimes(3);
    expect(upsertDayPoint).toHaveBeenCalledTimes(3);
    expect(upsertDayPoint).toHaveBeenCalledWith("balun", "balun-1", sliceDate, {
      stock: -1,
      price: -1,
    });
    expect(delay).not.toHaveBeenCalled();
  });

  it("does not abort idle Prom after consecutive -1/-1", async () => {
    const skus = Array.from({ length: 20 }, (_, i) => ({
      _id: { toString: () => `id${i + 1}` },
      productId: `balun-${i + 1}`,
    }));
    vi.mocked(loadSlicedSkusForKonk).mockResolvedValue(skus as never);

    const result = await runSkuSliceForKonkUtil("balun", new Date("2025-03-01T12:00:00.000Z"));

    expect(result.abortReason).toBeUndefined();
    expect(result.invalid).toBe(20);
    expect(result.errors).toBe(0);
    expect(getSkuStockDataUtil).toHaveBeenCalledTimes(20);
  });

  it("skips already filled Prom points and does not overwrite client ingest", async () => {
    vi.mocked(loadDayPointsForProductIds).mockResolvedValue({
      "balun-1": { stock: 10, price: 2 },
      "balun-2": { stock: -1, price: -1 },
    });

    const result = await runSkuSliceForKonkUtil("balun", new Date("2025-03-01T12:00:00.000Z"));

    expect(result).toEqual({
      saved: true,
      count: 0,
      total: 3,
      invalid: 2,
      errors: 0,
    });
    expect(getSkuStockDataUtil).toHaveBeenCalledTimes(2);
    expect(getSkuStockDataUtil).toHaveBeenCalledWith("id2");
    expect(getSkuStockDataUtil).toHaveBeenCalledWith("id3");
    expect(upsertDayPoint).not.toHaveBeenCalledWith(
      "balun",
      "balun-1",
      sliceDate,
      expect.anything(),
    );
  });
});
