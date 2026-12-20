import { Request, Response } from "express";
import { beforeEach, describe, expect, it } from "vitest";
import { Box } from "../../models/Box.js";
import { getAllBoxesController } from "../get-all-boxes/getAllBoxesController.js";

describe("getAllBoxesController", () => {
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

  it("200 returns empty array when no boxes", async () => {
    const req = {} as unknown as Request;
    await getAllBoxesController(req, res);
    expect(responseStatus.code).toBe(200);
    expect(responseJson.data).toEqual([]);
  });

  it("200 returns all boxes", async () => {
    await Box.create({ artikul: "1234-5678", barcodes: ["111"], quants: [10] });
    await Box.create({ artikul: "9999-0001", barcodes: ["222"], quants: [20] });
    const req = {} as unknown as Request;
    await getAllBoxesController(req, res);
    expect(responseStatus.code).toBe(200);
    expect((responseJson.data as unknown[]).length).toBe(2);
    expect(responseJson.pagination).toBeUndefined();
  });
});
