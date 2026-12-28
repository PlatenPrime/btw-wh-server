import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../skuSliceMonthStore.js", () => ({
  upsertDayPoint: vi.fn(),
}));

import { upsertDayPoint } from "../skuSliceMonthStore.js";
import { writeGroupSliceListingPoints } from "../writeGroupSliceListingPoints.js";

function card(productId: string, stock: number, price: number) {
  return {
    productId,
    title: "T",
    url: `https://partymall.ua/${productId}`,
    imageUrl: "https://partymall.ua/i.webp",
    stock,
    price,
  };
}

describe("writeGroupSliceListingPoints", () => {
  const sliceDate = new Date("2026-12-27T00:00:00.000Z");

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(upsertDayPoint).mockResolvedValue(undefined);
  });

  it("writes canonical listing points and last duplicate wins", async () => {
    const written = await writeGroupSliceListingPoints({
      konkName: "partymall",
      sliceDate,
      cards: [card("1064", 4, 171.6), card("1064", 2, 170), card("  ", 1, 1)],
    });

    expect(written).toEqual(["partymall-1064"]);
    expect(upsertDayPoint).toHaveBeenCalledTimes(1);
    expect(upsertDayPoint).toHaveBeenCalledWith("partymall", "partymall-1064", sliceDate, {
      stock: 2,
      price: 170,
    });
  });

  it("filters onlyProductIds and skips full -1/-1 when asked", async () => {
    const written = await writeGroupSliceListingPoints({
      konkName: "partymall",
      sliceDate,
      cards: [card("1", 3, 10), card("2", -1, -1), card("3", 1, 2)],
      onlyProductIds: new Set(["partymall-1", "partymall-2"]),
      skipFullMinusOne: true,
    });

    expect(written).toEqual(["partymall-1"]);
    expect(upsertDayPoint).toHaveBeenCalledTimes(1);
    expect(upsertDayPoint).toHaveBeenCalledWith("partymall", "partymall-1", sliceDate, {
      stock: 3,
      price: 10,
    });
  });

  it("writes listing -1 when skipFullMinusOne is off", async () => {
    const written = await writeGroupSliceListingPoints({
      konkName: "partymall",
      sliceDate,
      cards: [card("1", -1, -1)],
    });
    expect(written).toEqual(["partymall-1"]);
    expect(upsertDayPoint).toHaveBeenCalledWith("partymall", "partymall-1", sliceDate, {
      stock: -1,
      price: -1,
    });
  });
});
