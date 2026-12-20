import { Request, Response } from "express";
import { beforeEach, describe, expect, it } from "vitest";
import { createTestUser } from "../../../../test/setup.js";
import { Art } from "../../../arts/models/Art.js";
import { Event } from "../../../events/models/Event.js";
import { Box } from "../../models/Box.js";
import { updateBoxByIdController } from "../update-box-by-id/updateBoxByIdController.js";

describe("updateBoxByIdController", () => {
  let res: Response;
  let responseJson: Record<string, unknown>;
  let responseStatus: { code?: number };

  beforeEach(async () => {
    await Art.deleteMany({});
    await Box.deleteMany({});
    await Box.syncIndexes();
    await Event.deleteMany({});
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
    const req = { params: { id: "invalid" }, body: { quants: [5] } } as unknown as Request;
    await updateBoxByIdController(req, res);
    expect(responseStatus.code).toBe(400);
  });

  it("404 when box not found", async () => {
    const req = {
      params: { id: "000000000000000000000000" },
      body: { quants: [5] },
    } as unknown as Request;
    await updateBoxByIdController(req, res);
    expect(responseStatus.code).toBe(404);
    expect(responseJson.message).toBe("Box not found");
  });

  it("404 when art not found", async () => {
    const box = await Box.create({
      artikul: "1234-5678",
      barcodes: ["111"],
      quants: [10],
    });
    const req = {
      params: { id: box._id.toString() },
      body: { artikul: "9999-0001" },
    } as unknown as Request;
    await updateBoxByIdController(req, res);
    expect(responseStatus.code).toBe(404);
    expect(responseJson.message).toBe("Art not found");
  });

  it("409 when barcode already exists", async () => {
    await Box.create({ artikul: "1234-5678", barcodes: ["111"], quants: [10] });
    const second = await Box.create({
      artikul: "1234-5678",
      barcodes: ["222"],
      quants: [20],
    });
    const req = {
      params: { id: second._id.toString() },
      body: { barcodes: ["111"] },
    } as unknown as Request;
    await updateBoxByIdController(req, res);
    expect(responseStatus.code).toBe(409);
  });

  it("200 updates and returns data", async () => {
    const box = await Box.create({
      artikul: "1234-5678",
      barcodes: ["111"],
      quants: [10],
    });
    const req = {
      params: { id: box._id.toString() },
      body: { quants: [12, 24] },
    } as unknown as Request;
    await updateBoxByIdController(req, res);
    expect(responseStatus.code).toBe(200);
    expect((responseJson.data as { quants: number[] }).quants).toEqual([12, 24]);
  });

  it("200 creates audit event when req.user is present", async () => {
    const user = await createTestUser({ username: `box-upd-${Date.now()}` });
    const box = await Box.create({
      artikul: "1234-5678",
      barcodes: ["111"],
      quants: [10],
    });
    const req = {
      user: { id: user._id.toString(), role: "EDITOR" },
      params: { id: box._id.toString() },
      body: { quants: [11] },
    } as unknown as Request;
    await updateBoxByIdController(req, res);
    expect(responseStatus.code).toBe(200);
    const events = await Event.find({ department: "boxes" });
    expect(events).toHaveLength(1);
    expect(events[0].description).toContain("Оновлено коробку");
  });
});
