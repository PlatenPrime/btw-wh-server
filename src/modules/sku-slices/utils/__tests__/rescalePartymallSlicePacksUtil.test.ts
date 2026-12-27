import { beforeEach, describe, expect, it, vi } from "vitest";
import { Sku } from "../../../skus/models/Sku.js";
import { SkuSliceMonth } from "../../models/SkuSliceMonth.js";
import { seedSkuSliceMonthDay } from "../seedSkuSliceMonthDay.js";
import { getDayPoint } from "../skuSliceMonthStore.js";

vi.mock("../../../sku-reporting/utils/materializeSkuSliceSalesUtil.js", () => ({
  materializeSkuSliceSalesDateRange: vi.fn().mockResolvedValue({}),
}));
vi.mock("../../../../utils/delay.js", () => ({
  delay: vi.fn().mockResolvedValue(undefined),
}));

import { delay } from "../../../../utils/delay.js";
import { materializeSkuSliceSalesDateRange } from "../../../sku-reporting/utils/materializeSkuSliceSalesUtil.js";
import {
  previousSliceDayKey,
  rescalePartymallSlicePacksUtil,
} from "../rescalePartymallSlicePacksUtil.js";

const NOW = new Date("2026-12-27T12:00:00.000Z");

const PACK_HTML = `<html><body>
  <div class="ds-product-attributes-item">
    <div class="secondary-text"><span>Кількість в упаковці.</span></div>
    <span class="fw-500">100</span>
  </div>
</body></html>`;

const NO_PACK_HTML = `<html><body><div class="ds-product-attributes-item">
  <div class="secondary-text"><span>Колір</span></div>
  <span class="fw-500">Білий</span>
</div></body></html>`;

describe("rescalePartymallSlicePacksUtil", () => {
  beforeEach(async () => {
    await Sku.deleteMany({});
    await SkuSliceMonth.deleteMany({});
    vi.mocked(materializeSkuSliceSalesDateRange).mockClear();
    vi.mocked(delay).mockClear();
  });

  async function createSku(productId: string, url: string) {
    return Sku.create({
      konkName: "partymall",
      prodName: "pd",
      productId,
      title: "T",
      url,
    });
  }

  it("dry-run reports patches without writing", async () => {
    await createSku("partymall-1", "https://partymall.ua/p1");
    const day = new Date("2026-12-20T00:00:00.000Z");
    await seedSkuSliceMonthDay("partymall", day, {
      "partymall-1": { stock: 2300, price: 1.7 },
    });

    const result = await rescalePartymallSlicePacksUtil({
      apply: false,
      now: NOW,
      until: new Date("2026-12-27T00:00:00.000Z"),
      fetchHtml: async () => PACK_HTML,
      delayMs: () => 0,
    });

    expect(result.patchedDays).toBe(1);
    expect(await getDayPoint("partymall", "partymall-1", day)).toEqual({
      stock: 2300,
      price: 1.7,
    });
    expect(materializeSkuSliceSalesDateRange).not.toHaveBeenCalled();
  });

  it("apply converts piece units to packs and rematerializes sales", async () => {
    await createSku("partymall-1", "https://partymall.ua/p1");
    const day = new Date("2026-12-20T00:00:00.000Z");
    await seedSkuSliceMonthDay("partymall", day, {
      "partymall-1": { stock: 2300, price: 1.7 },
    });

    const result = await rescalePartymallSlicePacksUtil({
      apply: true,
      now: NOW,
      until: new Date("2026-12-27T00:00:00.000Z"),
      fetchHtml: async () => PACK_HTML,
      delayMs: () => 0,
    });

    expect(result.patchedDays).toBe(1);
    expect(await getDayPoint("partymall", "partymall-1", day)).toEqual({
      stock: 23,
      price: 170,
    });
    expect(materializeSkuSliceSalesDateRange).toHaveBeenCalled();
  });

  it("skips -1 points, non-divisible stock, missing pack and fetch errors", async () => {
    await createSku("partymall-ok", "https://partymall.ua/ok");
    await createSku("partymall-nopack", "https://partymall.ua/nopack");
    await createSku("partymall-fail", "https://partymall.ua/fail");
    const day = new Date("2026-12-20T00:00:00.000Z");
    await seedSkuSliceMonthDay("partymall", day, {
      "partymall-ok": { stock: 2301, price: 1.7 },
      "partymall-nopack": { stock: 10, price: 5 },
      "partymall-fail": { stock: 100, price: 2 },
    });
    await seedSkuSliceMonthDay("partymall", new Date("2026-12-21T00:00:00.000Z"), {
      "partymall-ok": { stock: -1, price: -1 },
    });

    const result = await rescalePartymallSlicePacksUtil({
      apply: true,
      now: NOW,
      until: new Date("2026-12-27T00:00:00.000Z"),
      fetchHtml: async (url) => {
        if (url.endsWith("/fail")) throw new Error("network");
        if (url.endsWith("/nopack")) return NO_PACK_HTML;
        return PACK_HTML;
      },
      delayMs: () => 0,
    });

    expect(result.skippedFetch).toBe(1);
    expect(result.skippedNoPack).toBe(1);
    expect(result.skippedDays).toBeGreaterThanOrEqual(2);
    expect(await getDayPoint("partymall", "partymall-ok", day)).toEqual({
      stock: 2301,
      price: 1.7,
    });
  });

  it("respects until cutoff", async () => {
    await createSku("partymall-1", "https://partymall.ua/p1");
    await seedSkuSliceMonthDay("partymall", new Date("2026-12-20T00:00:00.000Z"), {
      "partymall-1": { stock: 2300, price: 1.7 },
    });
    await seedSkuSliceMonthDay("partymall", new Date("2026-12-26T00:00:00.000Z"), {
      "partymall-1": { stock: 2300, price: 1.7 },
    });

    await rescalePartymallSlicePacksUtil({
      apply: true,
      now: NOW,
      until: new Date("2026-12-20T00:00:00.000Z"),
      fetchHtml: async () => PACK_HTML,
      delayMs: () => 0,
    });

    expect(
      await getDayPoint("partymall", "partymall-1", new Date("2026-12-20T00:00:00.000Z")),
    ).toEqual({ stock: 23, price: 170 });
    expect(
      await getDayPoint("partymall", "partymall-1", new Date("2026-12-26T00:00:00.000Z")),
    ).toEqual({ stock: 2300, price: 1.7 });
  });

  it("delays between sku product pages", async () => {
    await createSku("partymall-1", "https://partymall.ua/p1");
    await createSku("partymall-2", "https://partymall.ua/p2");
    await seedSkuSliceMonthDay("partymall", new Date("2026-12-20T00:00:00.000Z"), {
      "partymall-1": { stock: 2300, price: 1.7 },
      "partymall-2": { stock: 2300, price: 1.7 },
    });
    await rescalePartymallSlicePacksUtil({
      apply: false,
      now: NOW,
      fetchHtml: async () => PACK_HTML,
      delayMs: () => 4000,
    });
    expect(delay).toHaveBeenCalledWith(4000);
  });

  it("respects from cutoff, skips pack 1 and missing url", async () => {
    await createSku("partymall-1", "https://partymall.ua/p1");
    await createSku("partymall-pack1", "https://partymall.ua/p1pack");
    await Sku.create({
      konkName: "partymall",
      prodName: "pd",
      productId: "partymall-nourl",
      title: "T",
      url: "   ",
    });
    await seedSkuSliceMonthDay("partymall", new Date("2026-12-10T00:00:00.000Z"), {
      "partymall-1": { stock: 2300, price: 1.7 },
    });
    await seedSkuSliceMonthDay("partymall", new Date("2026-12-20T00:00:00.000Z"), {
      "partymall-1": { stock: 2300, price: 1.7 },
      "partymall-pack1": { stock: 5, price: 10 },
      "partymall-nourl": { stock: 10, price: 2 },
    });

    const onSku = vi.fn();
    const result = await rescalePartymallSlicePacksUtil({
      apply: true,
      now: NOW,
      from: new Date("2026-12-15T00:00:00.000Z"),
      until: new Date("2026-12-27T00:00:00.000Z"),
      fetchHtml: async (url) => {
        if (url.endsWith("/p1pack")) {
          return `<html><body>
            <div class="ds-product-attributes-item">
              <div class="secondary-text"><span>Кількість в упаковці.</span></div>
              <span class="fw-500">1</span>
            </div>
          </body></html>`;
        }
        return PACK_HTML;
      },
      delayMs: () => 0,
      onSku,
    });

    expect(result.skippedFetch).toBe(1);
    expect(result.skippedNoPack).toBe(1);
    expect(onSku).toHaveBeenCalled();
    expect(
      await getDayPoint("partymall", "partymall-1", new Date("2026-12-10T00:00:00.000Z")),
    ).toEqual({ stock: 2300, price: 1.7 });
    expect(
      await getDayPoint("partymall", "partymall-1", new Date("2026-12-20T00:00:00.000Z")),
    ).toEqual({ stock: 23, price: 170 });
    expect(
      await getDayPoint("partymall", "partymall-pack1", new Date("2026-12-20T00:00:00.000Z")),
    ).toEqual({ stock: 5, price: 10 });
  });

  it("computes yesterday key from kyiv slice calendar", () => {
    expect(previousSliceDayKey(NOW)).toBe("2026-12-26");
  });

  it("skips sku that only has today's slice point", async () => {
    await createSku("partymall-today", "https://partymall.ua/today");
    const today = new Date("2026-12-27T00:00:00.000Z");
    await seedSkuSliceMonthDay("partymall", today, {
      "partymall-today": { stock: 2300, price: 1.7 },
    });
    const fetchHtml = vi.fn(async () => PACK_HTML);

    const result = await rescalePartymallSlicePacksUtil({
      apply: true,
      now: NOW,
      until: today,
      fetchHtml,
      delayMs: () => 4000,
    });

    expect(fetchHtml).not.toHaveBeenCalled();
    expect(delay).not.toHaveBeenCalled();
    expect(result.skuCount).toBe(0);
    expect(result.skippedNoHistory).toBe(1);
    expect(await getDayPoint("partymall", "partymall-today", today)).toEqual({
      stock: 2300,
      price: 1.7,
    });
  });

  it("rescues sku with yesterday history and skips today-only neighbor", async () => {
    await createSku("partymall-old", "https://partymall.ua/old");
    await createSku("partymall-new", "https://partymall.ua/new");
    await seedSkuSliceMonthDay("partymall", new Date("2026-12-26T00:00:00.000Z"), {
      "partymall-old": { stock: 2300, price: 1.7 },
    });
    await seedSkuSliceMonthDay("partymall", new Date("2026-12-27T00:00:00.000Z"), {
      "partymall-new": { stock: 2300, price: 1.7 },
    });
    const fetchHtml = vi.fn(async () => PACK_HTML);

    const result = await rescalePartymallSlicePacksUtil({
      apply: true,
      now: NOW,
      until: new Date("2026-12-26T00:00:00.000Z"),
      fetchHtml,
      delayMs: () => 0,
    });

    expect(fetchHtml).toHaveBeenCalledTimes(1);
    expect(fetchHtml).toHaveBeenCalledWith("https://partymall.ua/old");
    expect(result.skuCount).toBe(1);
    expect(result.skippedNoHistory).toBe(1);
    expect(
      await getDayPoint("partymall", "partymall-old", new Date("2026-12-26T00:00:00.000Z")),
    ).toEqual({ stock: 23, price: 170 });
    expect(
      await getDayPoint("partymall", "partymall-new", new Date("2026-12-27T00:00:00.000Z")),
    ).toEqual({ stock: 2300, price: 1.7 });
  });

  it("ignores month docs with blank productId", async () => {
    await createSku("partymall-1", "https://partymall.ua/p1");
    await seedSkuSliceMonthDay("partymall", new Date("2026-12-20T00:00:00.000Z"), {
      "partymall-1": { stock: 2300, price: 1.7 },
    });
    await SkuSliceMonth.create({
      konkName: "partymall",
      productId: "   ",
      month: new Date("2026-12-01T00:00:00.000Z"),
      days: { "2026-12-20": { stock: 10, price: 1 } },
    });
    await SkuSliceMonth.create({
      konkName: "partymall",
      productId: "partymall-empty-days",
      month: new Date("2026-11-01T00:00:00.000Z"),
      days: {},
    });
    await SkuSliceMonth.collection.updateOne(
      { konkName: "partymall", productId: "partymall-empty-days" },
      { $unset: { days: "" } },
    );

    const result = await rescalePartymallSlicePacksUtil({
      apply: false,
      now: NOW,
      fetchHtml: async () => PACK_HTML,
      delayMs: () => 0,
    });
    expect(result.skuCount).toBe(1);
    expect(result.patchedDays).toBe(1);
  });
});
