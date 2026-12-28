import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../skuSliceMonthStore.js", () => ({
  loadDayPointsForProductIds: vi.fn(),
}));

import { loadDayPointsForProductIds } from "../skuSliceMonthStore.js";
import {
  collectSkusInvalidOrMissingDayPoints,
  collectSkusMissingDayPoints,
} from "../collectSkusMissingDayPoints.js";

describe("collectSkusMissingDayPoints", () => {
  const sliceDate = new Date("2026-12-27T00:00:00.000Z");

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns sku without a day key and keeps listing -1 out of leftovers", async () => {
    vi.mocked(loadDayPointsForProductIds).mockResolvedValue({
      "partymall-1": { stock: 1, price: 10 },
      "partymall-2": { stock: -1, price: -1 },
    });

    const missing = await collectSkusMissingDayPoints({
      konkName: "partymall",
      sliceDate,
      skus: [
        { productId: "partymall-1" },
        { productId: "partymall-2" },
        { productId: "partymall-3" },
        { productId: "  " },
      ],
    });

    expect(loadDayPointsForProductIds).toHaveBeenCalledWith(
      "partymall",
      ["partymall-1", "partymall-2", "partymall-3"],
      sliceDate,
    );
    expect(missing).toEqual([{ productId: "partymall-3" }]);
  });

  it("returns empty list when catalog has no product ids", async () => {
    vi.mocked(loadDayPointsForProductIds).mockResolvedValue({});
    const missing = await collectSkusMissingDayPoints({
      konkName: "partymall",
      sliceDate,
      skus: [{ productId: "" }, { productId: undefined }],
    });
    expect(missing).toEqual([]);
  });
});

describe("collectSkusInvalidOrMissingDayPoints", () => {
  const sliceDate = new Date("2026-12-27T00:00:00.000Z");

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns missing and invalid day points", async () => {
    vi.mocked(loadDayPointsForProductIds).mockResolvedValue({
      "partymall-1": { stock: 4, price: 10 },
      "partymall-2": { stock: -1, price: 10 },
    });

    const leftovers = await collectSkusInvalidOrMissingDayPoints({
      konkName: "partymall",
      sliceDate,
      skus: [
        { productId: "partymall-1" },
        { productId: "partymall-2" },
        { productId: "partymall-3" },
        { productId: "" },
      ],
    });

    expect(leftovers).toEqual([{ productId: "partymall-2" }, { productId: "partymall-3" }]);
  });
});
