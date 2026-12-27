import { beforeEach, describe, expect, it, vi } from "vitest";
import { SkuSliceMonth } from "../../../../models/SkuSliceMonth.js";
import { getDayPoint } from "../../../../utils/skuSliceMonthStore.js";

vi.mock("../../../../../skus/utils/getSkuStockDataUtil.js", () => ({
  getSkuStockDataUtil: vi.fn(),
  UNSUPPORTED_KONK_CODE: "UNSUPPORTED_KONK",
}));
vi.mock("../../../../utils/runGroupSkuSliceForSkugrTodayUtil.js", () => ({
  runGroupSkuSliceForSkugrTodayUtil: vi.fn(),
}));
vi.mock("../../../../../../utils/delay.js", () => ({
  delay: vi.fn().mockResolvedValue(undefined),
}));

import { getSkuStockDataUtil } from "../../../../../skus/utils/getSkuStockDataUtil.js";
import { Sku } from "../../../../../skus/models/Sku.js";
import { Skugr } from "../../../../../skugrs/models/Skugr.js";
import { runGroupSkuSliceForSkugrTodayUtil } from "../../../../utils/runGroupSkuSliceForSkugrTodayUtil.js";
import { runSkuSliceForSkugrTodayUtil } from "../runSkuSliceForSkugrTodayUtil.js";

describe("runSkuSliceForSkugrTodayUtil partymall group kind", () => {
  beforeEach(async () => {
    await Sku.deleteMany({});
    await Skugr.deleteMany({});
    await SkuSliceMonth.deleteMany({});
    vi.mocked(getSkuStockDataUtil).mockReset();
    vi.mocked(runGroupSkuSliceForSkugrTodayUtil).mockReset();
    vi.mocked(runGroupSkuSliceForSkugrTodayUtil).mockImplementation(async ({ counters }) => {
      counters.count = 1;
    });
  });

  it("uses group listing scrape instead of per-sku getter", async () => {
    const sku = await Sku.create({
      konkName: "partymall",
      prodName: "pd",
      productId: "partymall-1064",
      title: "T",
      url: "https://partymall.ua/p",
    });
    const skugr = await Skugr.create({
      konkName: "partymall",
      prodName: "pd",
      title: "G",
      url: "https://partymall.ua/g",
      skus: [sku._id],
    });

    const result = await runSkuSliceForSkugrTodayUtil({
      skugrId: skugr._id.toString(),
    });

    expect(getSkuStockDataUtil).not.toHaveBeenCalled();
    expect(runGroupSkuSliceForSkugrTodayUtil).toHaveBeenCalledWith(
      expect.objectContaining({
        konkName: "partymall",
        groupUrl: "https://partymall.ua/g",
      }),
    );
    expect(result).toMatchObject({ count: 1, total: 1 });
    expect(await getDayPoint("partymall", "partymall-1064", result!.sliceDate)).toBeNull();
  });
});
