import { beforeEach, describe, expect, it, vi } from "vitest";
import { toSliceDate } from "../../../../utils/sliceDate.js";
import { runSkuSliceForKonkUtil } from "../runSkuSliceForKonkUtil.js";

vi.mock("../../../skus/models/Sku.js", () => ({
  Sku: { find: vi.fn() },
}));
vi.mock("../../../skugrs/models/Skugr.js", () => ({
  Skugr: { find: vi.fn() },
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
vi.mock("../filterSlicedSkusForRotation.js", () => ({
  filterSlicedSkusForRotation: vi.fn(
    <T extends { _id: { toString(): string }; productId?: string }>(skus: T[]) => ({
      skus,
      rotation: null,
    }),
  ),
}));
vi.mock("../runGroupSkuSliceForKonkUtil.js", () => ({
  runGroupSkuSliceForKonkUtil: vi.fn(),
}));

import { Sku } from "../../../skus/models/Sku.js";
import { Skugr } from "../../../skugrs/models/Skugr.js";
import { getSkuStockDataUtil } from "../../../skus/utils/getSkuStockDataUtil.js";
import { upsertDayPoint } from "../skuSliceMonthStore.js";
import { ensureSkuSliceDayMeta, upsertSkuSliceDayMeta } from "../skuSliceDayMetaStore.js";
import { runGroupSkuSliceForKonkUtil } from "../runGroupSkuSliceForKonkUtil.js";

describe("runSkuSliceForKonkUtil group kind", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(ensureSkuSliceDayMeta).mockResolvedValue(undefined);
    vi.mocked(upsertSkuSliceDayMeta).mockResolvedValue({} as never);
    vi.mocked(Skugr.find).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([]),
      }),
    } as never);
    vi.mocked(Sku.find).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi
          .fn()
          .mockResolvedValue([{ _id: { toString: () => "id1" }, productId: "partymall-1" }]),
      }),
    } as never);
    vi.mocked(runGroupSkuSliceForKonkUtil).mockImplementation(async ({ counters }) => {
      counters.count = 1;
      return {
        abortReason: null,
        failedGroups: [{ skugrId: "g1", url: "https://partymall.ua/g" }],
        catalogTotal: 3,
      };
    });
  });

  it("routes partymall to group listing loop instead of per-sku getter", async () => {
    const result = await runSkuSliceForKonkUtil("partymall", new Date("2026-12-27T12:00:00.000Z"));
    expect(runGroupSkuSliceForKonkUtil).toHaveBeenCalledWith(
      expect.objectContaining({
        konkName: "partymall",
        sliceDate: toSliceDate(new Date("2026-12-27T12:00:00.000Z")),
      }),
    );
    expect(getSkuStockDataUtil).not.toHaveBeenCalled();
    expect(upsertDayPoint).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      saved: true,
      count: 1,
      total: 3,
      failedGroups: [{ skugrId: "g1", url: "https://partymall.ua/g" }],
    });
  });

  it("forwards group abortReason", async () => {
    vi.mocked(runGroupSkuSliceForKonkUtil).mockResolvedValue({
      abortReason: "origin_blocked",
      failedGroups: [],
      catalogTotal: 2,
    });
    const result = await runSkuSliceForKonkUtil("partymall", new Date("2026-12-27T12:00:00.000Z"));
    expect(result.abortReason).toBe("origin_blocked");
    expect(result.failedGroups).toBeUndefined();
    expect(result.total).toBe(2);
  });
});
