import { Request, Response } from "express";
import { beforeEach, describe, expect, it } from "vitest";
import { Box } from "../../models/Box.js";
import { getBoxesByArtikulController } from "../get-boxes-by-artikul/getBoxesByArtikulController.js";

describe("getBoxesByArtikulController", () => {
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

  it("400 when artikul invalid", async () => {
    const req = { params: { artikul: "ART" } } as unknown as Request;
    await getBoxesByArtikulController(req, res);
    expect(responseStatus.code).toBe(400);
  });

  it("200 returns boxes of artikul", async () => {
    await Box.create({ artikul: "1234-5678", barcodes: ["111"], quants: [10] });
    await Box.create({ artikul: "1234-5678", barcodes: ["222"], quants: [20] });
    const req = { params: { artikul: "1234-5678" } } as unknown as Request;
    await getBoxesByArtikulController(req, res);
    expect(responseStatus.code).toBe(200);
    expect((responseJson.data as unknown[]).length).toBe(2);
  });

  it("200 returns empty array when no boxes", async () => {
    const req = { params: { artikul: "1234-5678" } } as unknown as Request;
    await getBoxesByArtikulController(req, res);
    expect(responseStatus.code).toBe(200);
    expect(responseJson.data).toEqual([]);
  });
});
