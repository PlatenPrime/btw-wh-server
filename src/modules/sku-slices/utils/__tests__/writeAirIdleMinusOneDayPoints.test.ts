import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../skuSliceMonthStore.js", () => ({
  loadDayPointsForProductIds: vi.fn(),
  upsertDayPoint: vi.fn(),
}));

import { loadDayPointsForProductIds, upsertDayPoint } from "../skuSliceMonthStore.js";
import { writeAirIdleMinusOneDayPoints } from "../writeAirIdleMinusOneDayPoints.js";

describe("writeAirIdleMinusOneDayPoints", () => {
  const sliceDate = new Date("2025-03-01T00:00:00.000Z");

  beforeEach(() => {
    vi.mocked(loadDayPointsForProductIds).mockReset();
    vi.mocked(upsertDayPoint).mockReset();
    vi.mocked(upsertDayPoint).mockResolvedValue(undefined);
  });

  it("writes -1/-1 for unfilled keys and keeps valid client-ingest points", async () => {
    vi.mocked(loadDayPointsForProductIds).mockResolvedValue({
      "air-1": { stock: 4, price: 10 },
      "air-2": { stock: -1, price: -1 },
    });

    const result = await writeAirIdleMinusOneDayPoints({
      konkName: "air",
      sliceDate,
      withPid: [{ productId: "air-1" }, { productId: "air-2" }, { productId: "air-3" }],
    });

    expect(result).toEqual({ invalid: 2 });
    expect(upsertDayPoint).toHaveBeenCalledTimes(2);
    expect(upsertDayPoint).toHaveBeenCalledWith("air", "air-2", sliceDate, {
      stock: -1,
      price: -1,
    });
    expect(upsertDayPoint).toHaveBeenCalledWith("air", "air-3", sliceDate, {
      stock: -1,
      price: -1,
    });
    expect(upsertDayPoint).not.toHaveBeenCalledWith("air", "air-1", sliceDate, expect.anything());
  });
});
