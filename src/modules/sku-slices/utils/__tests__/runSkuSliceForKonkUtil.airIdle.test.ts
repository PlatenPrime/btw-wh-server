import { beforeEach, describe, expect, it, vi } from "vitest";
import { toSliceDate } from "../../../../utils/sliceDate.js";

vi.mock("../../../browser/air/utils/airIdleMode.js", () => ({
  AIR_IDLE_MODE: true,
}));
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
vi.mock("../../../../utils/delay.js", () => ({
  delay: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../filterSlicedSkusForRotation.js", () => ({
  filterSlicedSkusForRotation: vi.fn(
    <T extends { _id: { toString(): string }; productId?: string }>(skus: T[]) => ({
      skus,
      rotation: null,
    }),
  ),
}));

import { Sku } from "../../../skus/models/Sku.js";
import { Skugr } from "../../../skugrs/models/Skugr.js";
import { getSkuStockDataUtil } from "../../../skus/utils/getSkuStockDataUtil.js";
import { delay } from "../../../../utils/delay.js";
import { loadDayPointsForProductIds, upsertDayPoint } from "../skuSliceMonthStore.js";
import { ensureSkuSliceDayMeta, upsertSkuSliceDayMeta } from "../skuSliceDayMetaStore.js";
import { runSkuSliceForKonkUtil } from "../runSkuSliceForKonkUtil.js";

describe("runSkuSliceForKonkUtil air idle", () => {
  const sliceDate = toSliceDate(new Date("2025-03-01T12:00:00.000Z"));

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(upsertDayPoint).mockResolvedValue(undefined);
    vi.mocked(ensureSkuSliceDayMeta).mockResolvedValue(undefined);
    vi.mocked(upsertSkuSliceDayMeta).mockResolvedValue({} as never);
    vi.mocked(loadDayPointsForProductIds).mockResolvedValue({});
    vi.mocked(Skugr.find).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([
          {
            skus: Array.from({ length: 20 }, (_, i) => ({ toString: () => `id${i + 1}` })),
          },
        ]),
      }),
    } as never);
    vi.mocked(Sku.find).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue(
          Array.from({ length: 20 }, (_, i) => ({
            _id: { toString: () => `id${i + 1}` },
            productId: `air-${i + 1}`,
          })),
        ),
      }),
    } as never);
  });

  it("writes all -1/-1 without HTTP, pauses or consecutive abort", async () => {
    const result = await runSkuSliceForKonkUtil("air", new Date("2025-03-01T12:00:00.000Z"));

    expect(result).toEqual({
      saved: true,
      count: 0,
      total: 20,
      invalid: 20,
      errors: 0,
    });
    expect(result.abortReason).toBeUndefined();
    expect(getSkuStockDataUtil).not.toHaveBeenCalled();
    expect(delay).not.toHaveBeenCalled();
    expect(upsertDayPoint).toHaveBeenCalledTimes(20);
    expect(upsertDayPoint).toHaveBeenCalledWith("air", "air-1", sliceDate, {
      stock: -1,
      price: -1,
    });
  });

  it("does not overwrite a valid client-ingest point", async () => {
    vi.mocked(loadDayPointsForProductIds).mockResolvedValue({
      "air-1": { stock: 7, price: 11 },
    });

    const result = await runSkuSliceForKonkUtil("air", new Date("2025-03-01T12:00:00.000Z"));

    expect(result.invalid).toBe(19);
    expect(upsertDayPoint).toHaveBeenCalledTimes(19);
    expect(upsertDayPoint).not.toHaveBeenCalledWith("air", "air-1", sliceDate, expect.anything());
  });
});
