import { beforeEach, describe, expect, it, vi } from "vitest";
import { getClientPendingUtil } from "../getAirClientPendingUtil.js";

vi.mock("../../../../utils/loadSlicedSkusForKonk.js", () => ({
  loadSlicedSkusForKonk: vi.fn(),
}));
vi.mock("../../../../utils/skuSliceMonthStore.js", () => ({
  loadDayPointsForProductIds: vi.fn(),
}));

import { loadSlicedSkusForKonk } from "../../../../utils/loadSlicedSkusForKonk.js";
import { loadDayPointsForProductIds } from "../../../../utils/skuSliceMonthStore.js";

describe("getClientPendingUtil", () => {
  const now = new Date("2026-07-26T12:00:00.000Z");

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws for unsupported konk", async () => {
    await expect(getClientPendingUtil("yumi", now)).rejects.toThrow(/Unsupported/);
    expect(loadSlicedSkusForKonk).not.toHaveBeenCalled();
  });

  it("queues balun missing and -1 points", async () => {
    vi.mocked(loadSlicedSkusForKonk).mockResolvedValue([
      {
        _id: { toString: () => "s1" },
        productId: "balun-valid",
        title: "Valid",
        url: "https://balun.com.ua/ua/p1.html",
      },
      {
        _id: { toString: () => "s2" },
        productId: "balun-minus",
        title: "Minus",
        url: "https://balun.com.ua/ua/p2.html",
      },
      {
        _id: { toString: () => "s3" },
        productId: "balun-missing",
        title: "Missing",
        url: "https://balun.com.ua/ua/p3.html",
      },
    ] as never);
    vi.mocked(loadDayPointsForProductIds).mockResolvedValue({
      "balun-valid": { stock: 4, price: 1.1 },
      "balun-minus": { stock: -1, price: -1 },
    });

    const result = await getClientPendingUtil("Balun", now);

    expect(loadSlicedSkusForKonk).toHaveBeenCalledWith("balun", "_id productId title url");
    expect(result.items.map((item) => item.productId)).toEqual(["balun-minus", "balun-missing"]);
  });
});
