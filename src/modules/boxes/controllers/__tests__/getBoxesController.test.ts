import { Request, Response } from "express";
import { beforeEach, describe, expect, it } from "vitest";
import { Box } from "../../models/Box.js";
import { getBoxesController } from "../get-boxes/getBoxesController.js";

describe("getBoxesController", () => {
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

  it("400 when query invalid", async () => {
    const req = { query: { page: "0" } } as unknown as Request;
    await getBoxesController(req, res);
    expect(responseStatus.code).toBe(400);
  });

  it("200 returns paginated boxes", async () => {
    await Box.create({ artikul: "1234-5678", barcodes: ["111"], quants: [10] });
    const req = { query: { page: "1", limit: "10" } } as unknown as Request;
    await getBoxesController(req, res);
    expect(responseStatus.code).toBe(200);
    expect((responseJson.data as unknown[]).length).toBe(1);
    expect(responseJson.pagination).toMatchObject({ page: 1, limit: 10, total: 1 });
  });

  it("200 filters by search", async () => {
    await Box.create({ artikul: "1234-5678", barcodes: ["111"], quants: [10] });
    await Box.create({ artikul: "9999-0001", barcodes: ["222"], quants: [20] });
    const req = { query: { search: "9999" } } as unknown as Request;
    await getBoxesController(req, res);
    expect(responseStatus.code).toBe(200);
    expect((responseJson.data as unknown[]).length).toBe(1);
  });
});
