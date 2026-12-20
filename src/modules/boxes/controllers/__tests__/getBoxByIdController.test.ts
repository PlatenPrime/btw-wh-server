import { Request, Response } from "express";
import { beforeEach, describe, expect, it } from "vitest";
import { Box } from "../../models/Box.js";
import { getBoxByIdController } from "../get-box-by-id/getBoxByIdController.js";

describe("getBoxByIdController", () => {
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

  it("400 when id invalid", async () => {
    const req = { params: { id: "invalid" } } as unknown as Request;
    await getBoxByIdController(req, res);
    expect(responseStatus.code).toBe(400);
  });

  it("404 when box not found", async () => {
    const req = { params: { id: "000000000000000000000000" } } as unknown as Request;
    await getBoxByIdController(req, res);
    expect(responseStatus.code).toBe(404);
  });

  it("200 returns box data", async () => {
    const box = await Box.create({
      artikul: "1234-5678",
      barcodes: ["111"],
      quants: [10],
    });
    const req = { params: { id: box._id.toString() } } as unknown as Request;
    await getBoxByIdController(req, res);
    expect(responseStatus.code).toBe(200);
    expect((responseJson.data as { artikul: string }).artikul).toBe("1234-5678");
  });
});
