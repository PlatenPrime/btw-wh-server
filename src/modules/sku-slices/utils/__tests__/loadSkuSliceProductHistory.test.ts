import { beforeEach, describe, expect, it } from "vitest";
import { SkuSliceMonth } from "../../models/SkuSliceMonth.js";
import { seedSkuSliceMonthDay } from "../seedSkuSliceMonthDay.js";
import {
  historyPointsToSeries,
  loadKonkSkuSliceHistories,
  loadSkuSliceProductHistory,
} from "../loadSkuSliceProductHistory.js";

describe("historyPointsToSeries", () => {
  it("returns empty series for empty map", () => {
    expect(historyPointsToSeries(new Map())).toEqual([]);
  });

  it("builds a dense calendar and nulls invalid points", () => {
    const series = historyPointsToSeries(
      new Map([
        ["2026-12-20", { stock: 10, price: 2 }],
        ["2026-12-22", { stock: -1, price: -1 }],
      ]),
    );
    expect(series).toHaveLength(3);
    expect(series[0]?.point).toEqual({ stock: 10, price: 2 });
    expect(series[1]?.point).toBeNull();
    expect(series[2]?.point).toBeNull();
  });
});

describe("loadSkuSliceProductHistory", () => {
  beforeEach(async () => {
    await SkuSliceMonth.deleteMany({});
  });

  it("returns empty series when the product has no months", async () => {
    expect(await loadSkuSliceProductHistory("dojdevik", "missing")).toEqual([]);
  });

  it("skips invalid day payloads and trims productId", async () => {
    await SkuSliceMonth.collection.insertOne({
      konkName: "dojdevik",
      productId: "doj-trim",
      month: new Date("2026-12-01T00:00:00.000Z"),
      days: {
        "2026-12-20": { stock: 12, price: 3 },
        "2026-12-21": { stock: "x", price: 3 },
        "2026-12-22": null,
        "2026-12-23": { stock: 11, price: 3 },
      },
    });
    const series = await loadSkuSliceProductHistory("dojdevik", "  doj-trim  ");
    expect(series).toHaveLength(4);
    expect(series[0]?.point).toEqual({ stock: 12, price: 3 });
    expect(series[1]?.point).toBeNull();
    expect(series[2]?.point).toBeNull();
    expect(series[3]?.point).toEqual({ stock: 11, price: 3 });
  });

  it("loads full product history across months", async () => {
    await seedSkuSliceMonthDay("dojdevik", new Date("2026-11-30T00:00:00.000Z"), {
      "doj-1": { stock: 12, price: 3 },
    });
    await seedSkuSliceMonthDay("dojdevik", new Date("2026-12-01T00:00:00.000Z"), {
      "doj-1": { stock: 11, price: 3 },
    });

    const series = await loadSkuSliceProductHistory("dojdevik", "doj-1");
    expect(series[0]?.point).toEqual({ stock: 12, price: 3 });
    expect(series[series.length - 1]?.point).toEqual({ stock: 11, price: 3 });
  });
});

describe("loadKonkSkuSliceHistories", () => {
  beforeEach(async () => {
    await SkuSliceMonth.deleteMany({});
  });

  it("groups histories by productId and skips blank ids", async () => {
    await seedSkuSliceMonthDay("dojdevik", new Date("2026-12-20T00:00:00.000Z"), {
      "doj-1": { stock: 12, price: 3 },
      "doj-2": { stock: 4, price: 8 },
    });

    const histories = await loadKonkSkuSliceHistories("dojdevik");
    expect([...histories.keys()].sort()).toEqual(["doj-1", "doj-2"]);
    expect(histories.get("doj-1")?.[0]?.point).toEqual({ stock: 12, price: 3 });
  });

  it("skips blank productId month docs", async () => {
    await SkuSliceMonth.create({
      konkName: "dojdevik",
      productId: "   ",
      month: new Date("2026-12-01T00:00:00.000Z"),
      days: { "2026-12-20": { stock: 1, price: 1 } },
    });
    const histories = await loadKonkSkuSliceHistories("dojdevik");
    expect(histories.size).toBe(0);
  });
});
