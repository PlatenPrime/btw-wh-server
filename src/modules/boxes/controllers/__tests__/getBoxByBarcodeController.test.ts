import { Request, Response } from "express";
import { beforeEach, describe, expect, it } from "vitest";
import { Box } from "../../models/Box.js";
import { getBoxByBarcodeController } from "../get-box-by-barcode/getBoxByBarcodeController.js";

describe("getBoxByBarcodeController", () => {
  let res: Response;
  let responseJson: Record<string, unknown>;
  let responseStatus: { code?: number };

  beforeEach(async () => {
    await Box.deleteMany({});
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

  it("400 when barcode empty", async () => {
    const req = { params: { barcode: "  " } } as unknown as Request;
    await getBoxByBarcodeController(req, res);
    expect(responseStatus.code).toBe(400);
  });

  it("404 when box not found", async () => {
    const req = { params: { barcode: "missing" } } as unknown as Request;
    await getBoxByBarcodeController(req, res);
    expect(responseStatus.code).toBe(404);
  });

  it("200 returns box by barcode", async () => {
    await Box.create({
      artikul: "1234-5678",
      barcodes: ["111", "222"],
      quants: [10, 20],
    });
    const req = { params: { barcode: "222" } } as unknown as Request;
    await getBoxByBarcodeController(req, res);
    expect(responseStatus.code).toBe(200);
    expect((responseJson.data as { artikul: string }).artikul).toBe("1234-5678");
    expect((responseJson.data as { quants: number[] }).quants).toEqual([10, 20]);
  });
});
