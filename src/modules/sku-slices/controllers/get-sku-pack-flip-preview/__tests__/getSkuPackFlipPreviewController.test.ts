import type { Request, Response } from "express";
import { beforeEach, describe, expect, it } from "vitest";
import { Sku } from "../../../../skus/models/Sku.js";
import { SkuSliceMonth } from "../../../models/SkuSliceMonth.js";
import { seedSkuSliceMonthDay } from "../../../utils/seedSkuSliceMonthDay.js";
import { getSkuPackFlipPreviewController } from "../getSkuPackFlipPreviewController.js";

describe("getSkuPackFlipPreviewController", () => {
  let res: Response;
  let responseJson: Record<string, unknown>;
  let responseStatus: { code?: number };

  beforeEach(async () => {
    await Sku.deleteMany({});
    await SkuSliceMonth.deleteMany({});
    responseJson = {};
    responseStatus = {};
    res = {
      status(code: number) {
        responseStatus.code = code;
        return this;
      },
      json(data: unknown) {
        responseJson = data as Record<string, unknown>;
        return this;
      },
      headersSent: false,
    } as unknown as Response;
  });

  it("400 for invalid skuId", async () => {
    await getSkuPackFlipPreviewController(
      { params: { skuId: "bad" }, query: {} } as unknown as Request,
      res,
    );
    expect(responseStatus.code).toBe(400);
  });

  it("404 when sku is missing", async () => {
    await getSkuPackFlipPreviewController(
      { params: { skuId: "507f1f77bcf86cd799439011" }, query: {} } as unknown as Request,
      res,
    );
    expect(responseStatus.code).toBe(404);
  });

  it("200 returns preview", async () => {
    const sku = await Sku.create({
      konkName: "dojdevik",
      prodName: "candles",
      productId: "doj-1",
      title: "Candles",
      url: "https://dojdevik.example/1",
    });
    await seedSkuSliceMonthDay("dojdevik", new Date("2026-12-20T00:00:00.000Z"), {
      "doj-1": { stock: 3864, price: 6.27 },
    });
    await seedSkuSliceMonthDay("dojdevik", new Date("2026-12-21T00:00:00.000Z"), {
      "doj-1": { stock: 322, price: 63.92 },
    });
    await seedSkuSliceMonthDay("dojdevik", new Date("2026-12-22T00:00:00.000Z"), {
      "doj-1": { stock: 3864, price: 6.27 },
    });

    await getSkuPackFlipPreviewController(
      {
        params: { skuId: sku._id.toString() },
        query: { anchorDates: "2026-12-20" },
      } as unknown as Request,
      res,
    );
    expect(responseStatus.code).toBe(200);
    expect(responseJson.message).toBe("Sku pack-flip preview retrieved successfully");
    const data = responseJson.data as { days: Array<{ action: string }>; ok?: boolean };
    expect(data.ok).toBeUndefined();
    expect(data.days.some((day) => day.action === "rescale")).toBe(true);
  });
});
