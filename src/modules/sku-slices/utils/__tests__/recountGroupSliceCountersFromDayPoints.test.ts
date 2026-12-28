import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../skuSliceMonthStore.js", () => ({
  loadDayPointsForProductIds: vi.fn(),
}));

import { loadDayPointsForProductIds } from "../skuSliceMonthStore.js";
import { recountGroupSliceCountersFromDayPoints } from "../recountGroupSliceCountersFromDayPoints.js";

describe("recountGroupSliceCountersFromDayPoints", () => {
  const sliceDate = new Date("2026-12-27T00:00:00.000Z");

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("recounts filled and invalid from unique catalog points", async () => {
    vi.mocked(loadDayPointsForProductIds).mockResolvedValue({
      "partymall-1": { stock: 2, price: 10 },
      "partymall-2": { stock: -1, price: -1 },
    });
    const counters = { count: 99, invalid: 1, errors: 0 };

    await recountGroupSliceCountersFromDayPoints({
      konkName: "partymall",
      sliceDate,
      catalog: [
        { productId: "partymall-1" },
        { productId: "partymall-2" },
        { productId: "partymall-1" },
        { productId: "" },
      ],
      counters,
      invalidBase: 1,
      missingPointsAsErrors: false,
    });

    expect(counters).toEqual({ count: 1, invalid: 2, errors: 0 });
  });

  it("adds missing day points to errors when listing aborted", async () => {
    vi.mocked(loadDayPointsForProductIds).mockResolvedValue({
      "partymall-1": { stock: 2, price: 10 },
    });
    const counters = { count: 0, invalid: 0, errors: 2 };

    await recountGroupSliceCountersFromDayPoints({
      konkName: "partymall",
      sliceDate,
      catalog: [{ productId: "partymall-1" }, { productId: "partymall-later" }],
      counters,
      invalidBase: 0,
      missingPointsAsErrors: true,
    });

    expect(counters).toEqual({ count: 1, invalid: 0, errors: 3 });
  });
});
