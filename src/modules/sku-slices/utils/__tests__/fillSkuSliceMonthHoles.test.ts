import { describe, expect, it } from "vitest";
import {
  collectSkuSliceMonthHoleFills,
  mergeSkuSliceMonthDays,
  resolveSkuSliceHoleFillCronWindow,
} from "../fillSkuSliceMonthHoles.js";

const good = (stock: number, price: number) => ({ stock, price });

describe("mergeSkuSliceMonthDays", () => {
  it("merges valid day keys and skips broken keys / empty docs", () => {
    const merged = mergeSkuSliceMonthDays([
      { days: { "2026-09-02": good(1, 2), bad: good(9, 9) } },
      { days: null },
      {},
      { days: { "2026-10-01": { stock: -1, price: -1 } } },
    ]);
    expect(merged).toEqual({
      "2026-09-02": good(1, 2),
      "2026-10-01": { stock: -1, price: -1 },
    });
  });
});

describe("collectSkuSliceMonthHoleFills", () => {
  it("fills a single missing day from the left good point", () => {
    const fills = collectSkuSliceMonthHoleFills({
      "2026-09-02": good(10, 5),
      "2026-09-04": good(8, 5),
    });
    expect(fills).toEqual([{ dayKey: "2026-09-03", stock: 10, price: 5 }]);
  });

  it("fills a multi-day run of missing and -1 from the left anchor", () => {
    const fills = collectSkuSliceMonthHoleFills({
      "2026-09-01": good(10, 5),
      "2026-09-02": { stock: -1, price: -1 },
      "2026-09-04": { stock: 7, price: -1 },
      "2026-09-05": good(9, 6),
    });
    expect(fills).toEqual([
      { dayKey: "2026-09-02", stock: 10, price: 5 },
      { dayKey: "2026-09-03", stock: 10, price: 5 },
      { dayKey: "2026-09-04", stock: 10, price: 5 },
    ]);
  });

  it("does not fill leading or trailing holes", () => {
    expect(
      collectSkuSliceMonthHoleFills({
        "2026-09-01": { stock: -1, price: -1 },
        "2026-09-02": good(10, 5),
        "2026-09-03": { stock: -1, price: 5 },
      }),
    ).toEqual([]);
  });

  it("does not use a -1 point as the left anchor", () => {
    expect(
      collectSkuSliceMonthHoleFills({
        "2026-09-01": good(10, 5),
        "2026-09-02": { stock: -1, price: -1 },
        "2026-09-03": { stock: -1, price: -1 },
      }),
    ).toEqual([]);
  });

  it("fills a hole across a month boundary", () => {
    const fills = collectSkuSliceMonthHoleFills({
      "2026-09-30": good(4, 2),
      "2026-10-02": good(3, 2),
    });
    expect(fills).toEqual([{ dayKey: "2026-10-01", stock: 4, price: 2 }]);
  });

  it("clips writes to the window but uses anchors outside it", () => {
    const fills = collectSkuSliceMonthHoleFills(
      {
        "2026-09-09": good(11, 3),
        "2026-09-11": good(12, 3),
      },
      {
        from: new Date("2026-09-10T00:00:00.000Z"),
        to: new Date("2026-09-10T00:00:00.000Z"),
      },
    );
    expect(fills).toEqual([{ dayKey: "2026-09-10", stock: 11, price: 3 }]);
  });

  it("does not write days outside the window even if the run is bounded", () => {
    const fills = collectSkuSliceMonthHoleFills(
      {
        "2026-09-08": good(11, 3),
        "2026-09-12": good(12, 3),
      },
      {
        from: new Date("2026-09-10T00:00:00.000Z"),
        to: new Date("2026-09-10T00:00:00.000Z"),
      },
    );
    expect(fills).toEqual([{ dayKey: "2026-09-10", stock: 11, price: 3 }]);
  });

  it("is idempotent on already filled timelines", () => {
    expect(
      collectSkuSliceMonthHoleFills({
        "2026-09-02": good(10, 5),
        "2026-09-03": good(10, 5),
        "2026-09-04": good(8, 5),
      }),
    ).toEqual([]);
  });

  it("returns empty for no valid day keys", () => {
    expect(collectSkuSliceMonthHoleFills({})).toEqual([]);
    expect(collectSkuSliceMonthHoleFills({ nope: good(1, 1) })).toEqual([]);
  });
});

describe("resolveSkuSliceHoleFillCronWindow", () => {
  it("starts at the first day of the previous month and ends on the slice day", () => {
    const window = resolveSkuSliceHoleFillCronWindow(new Date("2026-01-15T12:00:00.000Z"));
    expect(window.dateFrom.toISOString()).toBe("2025-12-01T00:00:00.000Z");
    expect(window.dateTo.toISOString()).toBe("2026-01-15T00:00:00.000Z");
  });
});
