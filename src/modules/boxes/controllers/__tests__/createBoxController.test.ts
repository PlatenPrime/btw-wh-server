import { Request, Response } from "express";
import { beforeEach, describe, expect, it } from "vitest";
import { createTestUser } from "../../../../test/setup.js";
import { Art } from "../../../arts/models/Art.js";
import { Event } from "../../../events/models/Event.js";
import { Box } from "../../models/Box.js";
import { createBoxController } from "../create-box/createBoxController.js";

describe("createBoxController", () => {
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

  it("400 when payload invalid", async () => {
    const req = { body: { artikul: "1234-5678" } } as unknown as Request;
    await createBoxController(req, res);
    expect(responseStatus.code).toBe(400);
  });

  it("404 when art is missing", async () => {
    const req = {
      body: { artikul: "1234-5678", barcodes: ["111"], quants: [10] },
    } as unknown as Request;
    await createBoxController(req, res);
    expect(responseStatus.code).toBe(404);
    expect(responseJson.message).toBe("Art not found");
  });

  it("409 when barcode already exists", async () => {
    await Art.create({ artikul: "1234-5678", zone: "A1" });
    await Box.create({ artikul: "1234-5678", barcodes: ["111"], quants: [10] });
    const req = {
      body: { artikul: "1234-5678", barcodes: ["111"], quants: [20] },
    } as unknown as Request;
    await createBoxController(req, res);
    expect(responseStatus.code).toBe(409);
  });

  it("201 creates box and returns data", async () => {
    await Art.create({ artikul: "1234-5678", zone: "A1" });
    const req = {
      body: { artikul: "1234-5678", barcodes: ["111"], quants: [10] },
    } as unknown as Request;
    await createBoxController(req, res);
    expect(responseStatus.code).toBe(201);
    expect((responseJson.data as { artikul: string }).artikul).toBe("1234-5678");
    expect(await Box.countDocuments()).toBe(1);
  });

  it("201 creates audit event when req.user is present", async () => {
    await Art.create({ artikul: "1234-5678", zone: "A1" });
    const user = await createTestUser({ username: `box-event-${Date.now()}` });
    const req = {
      user: { id: user._id.toString(), role: "EDITOR" },
      body: { artikul: "1234-5678", barcodes: ["111"], quants: [10] },
    } as unknown as Request;
    await createBoxController(req, res);
    expect(responseStatus.code).toBe(201);
    const events = await Event.find({ department: "boxes" });
    expect(events).toHaveLength(1);
    expect(events[0].description).toContain("Створено коробку");
  });
});
