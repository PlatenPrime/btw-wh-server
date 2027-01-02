import { describe, expect, it } from "vitest";
import { buildSkugrDailySummaryTotals } from "../buildSkugrDailySummaryTotals.js";

describe("buildSkugrDailySummaryTotals", () => {
  it("returns zeros for an empty day list", () => {
    expect(buildSkugrDailySummaryTotals([])).toEqual({
      sales: 0,
      revenue: 0,
      stockChange: 0,
    });
  });

  it("keeps stockChange at 0 for a single day and copies that day's sales and revenue", () => {
    expect(buildSkugrDailySummaryTotals([{ stock: 7, sales: 2, revenue: 6 }])).toEqual({
      sales: 2,
      revenue: 6,
      stockChange: 0,
    });
  });

  it("sums sales and revenue and uses last minus first stock", () => {
    expect(
      buildSkugrDailySummaryTotals([
        { stock: 15, sales: 0, revenue: 0 },
        { stock: 11, sales: 4, revenue: 12 },
      ]),
    ).toEqual({
      sales: 4,
      revenue: 12,
      stockChange: -4,
    });
  });

  it("rounds summed revenue to kopecks", () => {
    expect(
      buildSkugrDailySummaryTotals([
        { stock: 3, sales: 1, revenue: 0.1 },
        { stock: 2, sales: 1, revenue: 0.2 },
      ]).revenue,
    ).toBe(0.3);
  });
});
