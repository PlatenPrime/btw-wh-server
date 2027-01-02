import { describe, expect, it } from "vitest";
import type { SkuSliceExcelSkuRow } from "../../../../../sku-reporting/utils/buildSkuSliceExcel.js";
import { orderSkugrSliceExcelRows } from "../orderSkugrSliceExcelRows.js";

const row = (productId: string, title: string): SkuSliceExcelSkuRow => ({
  title,
  url: "https://e.com",
  productId,
  konkName: "air",
  prodName: "p",
});

const d1 = new Date("2026-06-01T00:00:00.000Z");
const d2 = new Date("2026-06-02T00:00:00.000Z");

describe("orderSkugrSliceExcelRows", () => {
  it("keeps the original order when sortBy is omitted", () => {
    const rows = [row("zzz", "Z"), row("aaa", "A")];
    const ordered = orderSkugrSliceExcelRows(rows, { sortOrder: "asc" }, d1, d2, () => null);
    expect(ordered.map((item) => item.productId)).toEqual(["zzz", "aaa"]);
  });

  it("sorts by last-day stock desc", () => {
    const stocks: Record<string, number> = { low: 2, high: 9 };
    const rows = [row("low", "L"), row("high", "H")];
    const ordered = orderSkugrSliceExcelRows(rows, { sortBy: "stock" }, d1, d2, (_kn, pid) => ({
      stock: stocks[pid] ?? 0,
      price: 1,
    }));
    expect(ordered.map((item) => item.productId)).toEqual(["high", "low"]);
  });

  it("sorts by title asc", () => {
    const rows = [row("b", "Beta"), row("a", "Alpha")];
    const ordered = orderSkugrSliceExcelRows(
      rows,
      { sortBy: "title", sortOrder: "asc" },
      d1,
      d2,
      () => null,
    );
    expect(ordered.map((item) => item.productId)).toEqual(["a", "b"]);
  });

  it("sorts by title desc by default", () => {
    const rows = [row("b", "Beta"), row("a", "Alpha")];
    const ordered = orderSkugrSliceExcelRows(rows, { sortBy: "title" }, d1, d2, () => null);
    expect(ordered.map((item) => item.productId)).toEqual(["b", "a"]);
  });

  it("sorts by last-day stock asc", () => {
    const stocks: Record<string, number> = { low: 2, high: 9 };
    const rows = [row("low", "L"), row("high", "H")];
    const ordered = orderSkugrSliceExcelRows(
      rows,
      { sortBy: "stock", sortOrder: "asc" },
      d1,
      d2,
      (_kn, pid) => ({
        stock: stocks[pid] ?? 0,
        price: 1,
      }),
    );
    expect(ordered.map((item) => item.productId)).toEqual(["low", "high"]);
  });
});
