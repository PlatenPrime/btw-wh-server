import { describe, expect, it } from "vitest";
import { lastPeriodCoalescedStock } from "../lastPeriodCoalescedStock.js";

const sku = { konkName: "air", productId: "p1" };
const d1 = new Date("2026-06-01T00:00:00.000Z");
const d2 = new Date("2026-06-02T00:00:00.000Z");

describe("lastPeriodCoalescedStock", () => {
  it("returns the last day stock", () => {
    const stock = lastPeriodCoalescedStock(sku, d1, d2, (_kn, _pid, date) => {
      const key = date.toISOString().slice(0, 10);
      if (key === "2026-06-01") return { stock: 10, price: 1 };
      if (key === "2026-06-02") return { stock: 4, price: 1 };
      return null;
    });
    expect(stock).toBe(4);
  });

  it("forward-fills -1 on the last day from the previous valid stock", () => {
    const stock = lastPeriodCoalescedStock(sku, d1, d2, (_kn, _pid, date) => {
      const key = date.toISOString().slice(0, 10);
      if (key === "2026-06-01") return { stock: 10, price: 1 };
      if (key === "2026-06-02") return { stock: -1, price: -1 };
      return null;
    });
    expect(stock).toBe(10);
  });

  it("returns 0 when no valid stock exists in the coalesced range", () => {
    expect(lastPeriodCoalescedStock(sku, d1, d2, () => null)).toBe(0);
  });
});
