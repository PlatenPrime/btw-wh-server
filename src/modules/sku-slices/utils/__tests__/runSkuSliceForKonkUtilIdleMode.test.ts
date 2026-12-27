import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
import { loadSlicedSkusForKonk } from "../loadSlicedSkusForKonk.js";
import { upsertDayPoint } from "../skuSliceMonthStore.js";
import { ensureSkuSliceDayMeta } from "../skuSliceDayMetaStore.js";

describe("runSkuSliceForKonkUtil — inactive Prom konks", () => {
  beforeEach(() => {
    vi.mocked(ensureSkuSliceDayMeta).mockResolvedValue(undefined);
    vi.mocked(loadSlicedSkusForKonk).mockResolvedValue([
      { _id: { toString: () => "id1" }, productId: "balun-1" },
    ] as never);
    vi.mocked(getSkuStockDataUtil).mockResolvedValue({ stock: -1, price: -1 });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("does not write idle -1 points for inactive balun", async () => {
    await expect(
      runSkuSliceForKonkUtil("balun", new Date("2025-03-01T12:00:00.000Z")),
    ).rejects.toMatchObject({ code: "INACTIVE_COMPETITOR" });
    expect(getSkuStockDataUtil).not.toHaveBeenCalled();
    expect(upsertDayPoint).not.toHaveBeenCalled();
    expect(ensureSkuSliceDayMeta).not.toHaveBeenCalled();
  });

  it("does not write idle -1 points for inactive dojdevik", async () => {
    await expect(
      runSkuSliceForKonkUtil("dojdevik", new Date("2025-03-01T12:00:00.000Z")),
    ).rejects.toMatchObject({ code: "INACTIVE_COMPETITOR" });
    expect(upsertDayPoint).not.toHaveBeenCalled();
  });
});
