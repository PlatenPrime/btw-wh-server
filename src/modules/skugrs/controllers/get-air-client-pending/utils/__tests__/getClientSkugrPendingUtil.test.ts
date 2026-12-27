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

  it("throws for inactive balun", async () => {
    await expect(getClientSkugrPendingUtil("balun")).rejects.toThrow(/Unsupported/);
  });

  it("returns only requested konk groups with url", async () => {
    const air = await Skugr.create({
      konkName: "air",
      prodName: "p1",
      title: "Air A",
      url: "https://airballoons.com.ua/g1",
      skus: [],
    });
    await Skugr.create({
      konkName: "balun",
      prodName: "p2",
      title: "Balun",
      url: "https://balun.com.ua/ua/g1",
      skus: [],
    });

    const result = await getClientSkugrPendingUtil("air");
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.skugrId).toBe(air._id.toString());
  });
});
