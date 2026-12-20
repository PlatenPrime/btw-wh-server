import { Request, Response } from "express";
import { beforeEach, describe, expect, it } from "vitest";
import { createTestUser } from "../../../../test/setup.js";
import { Event } from "../../../events/models/Event.js";
import { Box } from "../../models/Box.js";
import { deleteBoxByIdController } from "../delete-box-by-id/deleteBoxByIdController.js";

describe("deleteBoxByIdController", () => {
  let res: Response;
  let responseStatus: { code?: number };

  beforeEach(async () => {
    await Box.deleteMany({});
    await Event.deleteMany({});
    responseStatus = {};
    res = {
      status(code: number) {
        responseStatus.code = code;
        return this;
      },
      json(_data: unknown) {
        return this;
      },
      headersSent: false,
    } as unknown as Response;
  });

  it("400 when id invalid", async () => {
    const req = { params: { id: "invalid" } } as unknown as Request;
    await deleteBoxByIdController(req, res);
    expect(responseStatus.code).toBe(400);
  });

  it("404 when box not found", async () => {
    const req = { params: { id: "000000000000000000000000" } } as unknown as Request;
    await deleteBoxByIdController(req, res);
    expect(responseStatus.code).toBe(404);
  });

  it("200 deletes box", async () => {
    const box = await Box.create({
      artikul: "1234-5678",
      barcodes: ["111"],
      quants: [10],
    });
    const req = { params: { id: box._id.toString() } } as unknown as Request;
    await deleteBoxByIdController(req, res);
    expect(responseStatus.code).toBe(200);
    expect(await Box.findById(box._id)).toBeNull();
  });

  it("200 creates audit event when req.user is present", async () => {
    const user = await createTestUser({ username: `box-del-${Date.now()}` });
    const box = await Box.create({
      artikul: "1234-5678",
      barcodes: ["111"],
      quants: [10],
    });
    const req = {
      user: { id: user._id.toString(), role: "ADMIN" },
      params: { id: box._id.toString() },
    } as unknown as Request;
    await deleteBoxByIdController(req, res);
    expect(responseStatus.code).toBe(200);
    const events = await Event.find({ department: "boxes" });
    expect(events).toHaveLength(1);
    expect(events[0].description).toContain("Видалено коробку");
  });
});
