import { beforeEach, describe, expect, it } from "vitest";
import { Skugr } from "../../../../models/Skugr.js";
import { getClientSkugrPendingUtil } from "../getAirClientSkugrPendingUtil.js";

describe("getClientSkugrPendingUtil", () => {
  beforeEach(async () => {
    await Skugr.deleteMany({});
  });

  it("throws for unsupported konk", async () => {
    await expect(getClientSkugrPendingUtil("yumi")).rejects.toThrow(/Unsupported/);
  });

  it("returns only requested konk groups with url", async () => {
    const balun = await Skugr.create({
      konkName: "balun",
      prodName: "p1",
      title: "Balun A",
      url: "https://balun.com.ua/ua/g1",
      skus: [],
    });
    await Skugr.create({
      konkName: "air",
      prodName: "p2",
      title: "Air",
      url: "https://airballoons.com.ua/g",
      skus: [],
    });

    const result = await getClientSkugrPendingUtil("balun");
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.skugrId).toBe(balun._id.toString());
  });
});
