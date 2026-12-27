import { beforeEach, describe, expect, it, vi } from "vitest";
import { toSliceDate } from "../../../../../../utils/sliceDate.js";
import { seedSkuSliceMonthDay } from "../../../../utils/seedSkuSliceMonthDay.js";
import { SkuSliceMonth } from "../../../../models/SkuSliceMonth.js";
import { getDayPoint } from "../../../../utils/skuSliceMonthStore.js";

vi.mock("../../../../../skus/utils/getSkuStockDataUtil.js", () => ({
  getSkuStockDataUtil: vi.fn(),
  UNSUPPORTED_KONK_CODE: "UNSUPPORTED_KONK",
}));
vi.mock("../../../../../../utils/delay.js", () => ({
  delay: vi.fn().mockResolvedValue(undefined),
}));

import { getSkuStockDataUtil } from "../../../../../skus/utils/getSkuStockDataUtil.js";
import { Sku } from "../../../../../skus/models/Sku.js";
import { Skugr } from "../../../../../skugrs/models/Skugr.js";
import { delay } from "../../../../../../utils/delay.js";
import { runSkuSliceForSkugrTodayUtil } from "../runSkuSliceForSkugrTodayUtil.js";

describe("runSkuSliceForSkugrTodayUtil — inactive Prom konks", () => {
  beforeEach(async () => {
    await Sku.deleteMany({});
    await Skugr.deleteMany({});
    await SkuSliceMonth.deleteMany({});
    vi.mocked(getSkuStockDataUtil).mockReset();
    vi.mocked(delay).mockClear();
  });

  it("rejects inactive balun without writing today points", async () => {
    const sku = await Sku.create({
      konkName: "balun",
      prodName: "pd",
      productId: "balun-idle-1",
      title: "T1",
      url: "https://e.com/1",
    });
    const skugr = await Skugr.create({
      konkName: "balun",
      prodName: "pd",
      title: "G",
      url: "https://e.com/g",
      skus: [sku._id],
    });

    await expect(
      runSkuSliceForSkugrTodayUtil({
        skugrId: skugr._id.toString(),
      }),
    ).rejects.toMatchObject({ code: "INACTIVE_COMPETITOR" });
    expect(getSkuStockDataUtil).not.toHaveBeenCalled();
    expect(await getDayPoint("balun", "balun-idle-1", toSliceDate(new Date()))).toBeNull();
    expect(delay).not.toHaveBeenCalled();
  });

  it("does not mutate filled dojdevik history", async () => {
    const sku = await Sku.create({
      konkName: "dojdevik",
      prodName: "pd",
      productId: "doj-idle-1",
      title: "T",
      url: "https://e.com/1",
    });
    const skugr = await Skugr.create({
      konkName: "dojdevik",
      prodName: "pd",
      title: "G",
      url: "https://e.com/g",
      skus: [sku._id],
    });
    const today = toSliceDate(new Date());
    await seedSkuSliceMonthDay("dojdevik", today, { "doj-idle-1": { stock: 8, price: 3 } });

    await expect(
      runSkuSliceForSkugrTodayUtil({
        skugrId: skugr._id.toString(),
      }),
    ).rejects.toMatchObject({ code: "INACTIVE_COMPETITOR" });
    expect(getSkuStockDataUtil).not.toHaveBeenCalled();
    expect(await getDayPoint("dojdevik", "doj-idle-1", today)).toEqual({
      stock: 8,
      price: 3,
    });
  });
});
