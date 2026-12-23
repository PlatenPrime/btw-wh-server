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
vi.mock("../../../../../browser/promua/promuaIdleMode.js", () => ({
  PROMUA_IDLE_MODE: true,
  isPromUaIdleSliceKonk: (konkName: string) =>
    ["balun", "dojdevik"].includes(konkName.trim().toLowerCase()),
}));

import { getSkuStockDataUtil } from "../../../../../skus/utils/getSkuStockDataUtil.js";
import { Sku } from "../../../../../skus/models/Sku.js";
import { Skugr } from "../../../../../skugrs/models/Skugr.js";
import { delay } from "../../../../../../utils/delay.js";
import { runSkuSliceForSkugrTodayUtil } from "../runSkuSliceForSkugrTodayUtil.js";

describe("runSkuSliceForSkugrTodayUtil — PROMUA_IDLE_MODE", () => {
  beforeEach(async () => {
    await Sku.deleteMany({});
    await Skugr.deleteMany({});
    await SkuSliceMonth.deleteMany({});
    vi.mocked(getSkuStockDataUtil).mockReset();
    vi.mocked(delay).mockClear();
  });

  it("writes -1/-1 for pending Prom SKUs without scrape pace", async () => {
    const sku1 = await Sku.create({
      konkName: "balun",
      prodName: "pd",
      productId: "balun-idle-1",
      title: "T1",
      url: "https://e.com/1",
    });
    const sku2 = await Sku.create({
      konkName: "balun",
      prodName: "pd",
      productId: "balun-idle-2",
      title: "T2",
      url: "https://e.com/2",
    });
    const skugr = await Skugr.create({
      konkName: "balun",
      prodName: "pd",
      title: "G",
      url: "https://e.com/g",
      skus: [sku1._id, sku2._id],
    });

    vi.mocked(getSkuStockDataUtil).mockResolvedValue({ stock: -1, price: -1 });

    const result = await runSkuSliceForSkugrTodayUtil({
      skugrId: skugr._id.toString(),
    });

    expect(result).toMatchObject({
      total: 2,
      count: 0,
      invalid: 2,
      errors: 0,
    });
    expect(await getDayPoint("balun", "balun-idle-1", result!.sliceDate)).toEqual({
      stock: -1,
      price: -1,
    });
    expect(delay).not.toHaveBeenCalled();
  });

  it("does not overwrite a filled Prom point", async () => {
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

    const result = await runSkuSliceForSkugrTodayUtil({
      skugrId: skugr._id.toString(),
    });

    expect(getSkuStockDataUtil).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      total: 1,
      count: 0,
      invalid: 0,
      errors: 0,
    });
    expect(await getDayPoint("dojdevik", "doj-idle-1", result!.sliceDate)).toEqual({
      stock: 8,
      price: 3,
    });
  });
});
