import { describe, expect, it } from "vitest";
import type { SkuSalesExcelSkuRow } from "../../../get-sku-sales-excel/utils/buildSkuSalesExcel.js";
import { orderSkugrSalesExcelRows } from "../orderSkugrSalesExcelRows.js";

const row = (productId: string, title: string): SkuSalesExcelSkuRow => ({
  title,
  url: "https://e.com",
  productId,
  konkName: "air",
  competitorTitle: "Air",
  producerName: "P",
});

const d1 = new Date("2026-06-01T00:00:00.000Z");
const d2 = new Date("2026-06-02T00:00:00.000Z");

describe("orderSkugrSalesExcelRows", () => {
  it("keeps the original order when sortBy is omitted", () => {
    const rows = [row("zzz", "Z"), row("aaa", "A")];
    const ordered = orderSkugrSalesExcelRows(
      rows,
      { sortOrder: "asc" },
      d1,
      d2,
      () => null,
      new Set(),
    );
    expect(ordered.map((item) => item.productId)).toEqual(["zzz", "aaa"]);
  });

  it("sorts by title desc by default", () => {
    const rows = [row("a", "Alpha"), row("b", "Beta")];
    const ordered = orderSkugrSalesExcelRows(
      rows,
      { sortBy: "title" },
      d1,
      d2,
      () => null,
      new Set(),
    );
    expect(ordered.map((item) => item.productId)).toEqual(["b", "a"]);
  });

  it("sorts by title asc", () => {
    const rows = [row("a", "Alpha"), row("b", "Beta")];
    const ordered = orderSkugrSalesExcelRows(
      rows,
      { sortBy: "title", sortOrder: "asc" },
      d1,
      d2,
      () => null,
      new Set(),
    );
    expect(ordered.map((item) => item.productId)).toEqual(["a", "b"]);
  });

  it("sorts by sales asc using period totals", () => {
    const stocks: Record<string, Record<string, number>> = {
      "aaa-low": { "2026-05-31": 10, "2026-06-01": 9, "2026-06-02": 8 },
      "zzz-high": { "2026-05-31": 50, "2026-06-01": 40, "2026-06-02": 20 },
    };
    const rows = [row("aaa-low", "A"), row("zzz-high", "Z")];
    const ordered = orderSkugrSalesExcelRows(
      rows,
      { sortBy: "sales", sortOrder: "asc" },
      d1,
      d2,
      (_kn, pid, date) => {
        const key = date.toISOString().slice(0, 10);
        const stock = stocks[pid]?.[key];
        return stock === undefined ? null : { stock, price: 1 };
      },
      new Set(),
    );
    expect(ordered.map((item) => item.productId)).toEqual(["aaa-low", "zzz-high"]);
  });

  it("sorts by revenue desc", () => {
    const items: Record<string, Record<string, { stock: number; price: number }>> = {
      cheap: {
        "2026-05-31": { stock: 20, price: 1 },
        "2026-06-01": { stock: 10, price: 1 },
        "2026-06-02": { stock: 5, price: 1 },
      },
      pricey: {
        "2026-05-31": { stock: 10, price: 50 },
        "2026-06-01": { stock: 9, price: 50 },
        "2026-06-02": { stock: 8, price: 50 },
      },
    };
    const rows = [row("cheap", "C"), row("pricey", "P")];
    const ordered = orderSkugrSalesExcelRows(
      rows,
      { sortBy: "revenue" },
      d1,
      d2,
      (_kn, pid, date) => items[pid]?.[date.toISOString().slice(0, 10)] ?? null,
      new Set(),
    );
    expect(ordered.map((item) => item.productId)).toEqual(["pricey", "cheap"]);
  });

  it("applies recountDays when scoring sales", () => {
    const stocks: Record<string, Record<string, number>> = {
      recounted: { "2026-05-31": 50, "2026-06-01": 10, "2026-06-02": 9 },
      steady: { "2026-05-31": 20, "2026-06-01": 18, "2026-06-02": 16 },
    };
    const rows = [row("recounted", "R"), row("steady", "S")];
    const lookup = (_kn: string, pid: string, date: Date) => {
      const stock = stocks[pid]?.[date.toISOString().slice(0, 10)];
      return stock === undefined ? null : { stock, price: 1 };
    };
    const withoutRecount = orderSkugrSalesExcelRows(
      rows,
      { sortBy: "sales" },
      d1,
      d2,
      lookup,
      new Set(),
    );
    const withRecount = orderSkugrSalesExcelRows(
      rows,
      { sortBy: "sales" },
      d1,
      d2,
      lookup,
      new Set(["2026-06-01"]),
    );
    expect(withoutRecount.map((item) => item.productId)).toEqual(["recounted", "steady"]);
    expect(withRecount.map((item) => item.productId)).toEqual(["steady", "recounted"]);
  });
});
