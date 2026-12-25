import { Request, Response } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/sendTelegramMessageUtil.js", () => ({
  sendTelegramMessageUtil: vi.fn(),
}));

import { createTestUser } from "../../../../../test/setup.js";
import { Event } from "../../../../events/models/Event.js";
import { sendTelegramMessageController } from "../sendTelegramMessageController.js";
import { sendTelegramMessageUtil } from "../utils/sendTelegramMessageUtil.js";

describe("sendTelegramMessageController", () => {
  let res: Response;
  let responseJson: Record<string, unknown>;
  let responseStatus: { code?: number };

  beforeEach(async () => {
    await Event.deleteMany({});
    vi.mocked(sendTelegramMessageUtil).mockReset();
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
    const req = { body: { destination: "defs" } } as unknown as Request;
    await sendTelegramMessageController(req, res);
    expect(responseStatus.code).toBe(400);
    expect(responseJson.message).toBe("Validation error");
    expect(sendTelegramMessageUtil).not.toHaveBeenCalled();
  });

  it("404 when user is not found", async () => {
    vi.mocked(sendTelegramMessageUtil).mockResolvedValue({ status: "user_not_found" });
    const req = {
      body: { destination: "user", message: "hello", username: "ghost" },
    } as unknown as Request;
    await sendTelegramMessageController(req, res);
    expect(responseStatus.code).toBe(404);
    expect(responseJson.message).toBe("User not found");
  });

  it("400 when user telegram is missing", async () => {
    vi.mocked(sendTelegramMessageUtil).mockResolvedValue({ status: "telegram_missing" });
    const req = {
      body: { destination: "user", message: "hello", username: "notelega" },
    } as unknown as Request;
    await sendTelegramMessageController(req, res);
    expect(responseStatus.code).toBe(400);
    expect(responseJson.message).toBe("User telegram is not set");
  });

  it("200 sends chat message and writes audit event", async () => {
    const user = await createTestUser({ username: `tg-event-${Date.now()}`, role: "admin" });
    vi.mocked(sendTelegramMessageUtil).mockResolvedValue({
      status: "ok",
      destination: "defs",
      chunkCount: 1,
    });
    const req = {
      user: { id: user._id.toString(), role: "ADMIN" },
      body: { destination: "defs", message: "hello defs" },
    } as unknown as Request;

    await sendTelegramMessageController(req, res);

    expect(responseStatus.code).toBe(200);
    expect(responseJson).toEqual({
      message: "Telegram message sent successfully",
      data: { destination: "defs", chunkCount: 1 },
    });
    const events = await Event.find({ department: "telegram" });
    expect(events).toHaveLength(1);
    expect(events[0].type).toBe("other");
    expect(events[0].description).toContain("destination=defs");
    expect(events[0].description).toContain("length=10");
    expect(events[0].description).not.toContain("hello defs");
  });

  it("200 includes username for user destination", async () => {
    vi.mocked(sendTelegramMessageUtil).mockResolvedValue({
      status: "ok",
      destination: "user",
      chunkCount: 2,
      username: "worker",
    });
    const req = {
      body: { destination: "user", message: "hello", username: "worker" },
    } as unknown as Request;

    await sendTelegramMessageController(req, res);

    expect(responseStatus.code).toBe(200);
    expect(responseJson.data).toEqual({
      destination: "user",
      chunkCount: 2,
      username: "worker",
    });
  });

  it("500 when util throws", async () => {
    vi.mocked(sendTelegramMessageUtil).mockRejectedValue(new Error("tg fail"));
    const req = {
      body: { destination: "defs", message: "hello" },
    } as unknown as Request;
    await sendTelegramMessageController(req, res);
    expect(responseStatus.code).toBe(500);
    expect(responseJson.message).toBe("Server error");
  });
});
