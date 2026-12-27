import { Request, Response } from "express";
import { beforeEach, describe, expect, it } from "vitest";
import { createTestUser } from "../../../../test/setup.js";
import { Event } from "../../../events/models/Event.js";
import { Sku } from "../../../skus/models/Sku.js";
import { Skugr } from "../../models/Skugr.js";
import { createSkugrController } from "../create-skugr/createSkugrController.js";

describe("createSkugrController", () => {
  let res: Response;
  let responseJson: Record<string, unknown>;
  let responseStatus: { code?: number };

  beforeEach(async () => {
    await Skugr.deleteMany({});
    await Sku.deleteMany({});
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

  it("400 on validation error", async () => {
    const req = { body: { title: "" } } as unknown as Request;
    await createSkugrController(req, res);
    expect(responseStatus.code).toBe(400);
  });

  it("201 creates skugr", async () => {
    const req = {
      body: {
        konkName: "k1",
        prodName: "p1",
        title: "Group",
        url: "https://k1.com/g",
        skus: [],
      },
    } as unknown as Request;

    await createSkugrController(req, res);

    expect(responseStatus.code).toBe(201);
    expect((responseJson.data as { title: string }).title).toBe("Group");
    expect((responseJson.data as { pageUrl: string }).pageUrl).toBe("");
  });

  it("201 creates skugr with pageUrl", async () => {
    const req = {
      body: {
        konkName: "k1",
        prodName: "p1",
        title: "Group page",
        url: "https://k1.com/g-page",
        pageUrl: "https://k1.com/page",
        skus: [],
      },
    } as unknown as Request;

    await createSkugrController(req, res);

    expect(responseStatus.code).toBe(201);
    expect((responseJson.data as { pageUrl: string }).pageUrl).toBe("https://k1.com/page");
  });

  it("400 on invalid pageUrl", async () => {
    const req = {
      body: {
        konkName: "k1",
        prodName: "p1",
        title: "Group",
        url: "https://k1.com/g-bad-page",
        pageUrl: "nope",
        skus: [],
      },
    } as unknown as Request;

    await createSkugrController(req, res);
    expect(responseStatus.code).toBe(400);
  });

  it("400 when sku id invalid reference", async () => {
    const req = {
      body: {
        konkName: "k1",
        prodName: "p1",
        title: "Group",
        url: "https://k1.com/g2",
        skus: ["507f1f77bcf86cd799439011"],
      },
    } as unknown as Request;

    await createSkugrController(req, res);

    expect(responseStatus.code).toBe(400);
  });

  it("201 with valid sku ids", async () => {
    const sku = await Sku.create({
      konkName: "k1",
      prodName: "p1",
      productId: "k1-skugr-ctrl",
      title: "S",
      url: "https://k1.com/s-only",
    });

    const req = {
      body: {
        konkName: "k1",
        prodName: "p1",
        title: "Group",
        url: "https://k1.com/g3",
        skus: [sku._id.toString()],
      },
    } as unknown as Request;

    await createSkugrController(req, res);

    expect(responseStatus.code).toBe(201);
    const data = responseJson.data as { skus: string[] };
    expect(data.skus).toEqual([sku._id.toString()]);
  });

  it("201 creates audit event when req.user is present", async () => {
    const user = await createTestUser({ username: `skugr-event-${Date.now()}` });
    const req = {
      user: { id: user._id.toString(), role: "ADMIN" },
      body: {
        konkName: "k1",
        prodName: "p1",
        title: "Audited Group",
        url: "https://k1.com/g-audited",
        skus: [],
      },
    } as unknown as Request;

    await createSkugrController(req, res);

    expect(responseStatus.code).toBe(201);
    const events = await Event.find({ department: "skugrs" });
    expect(events).toHaveLength(1);
    expect(events[0].userId.toString()).toBe(user._id.toString());
  });
});
