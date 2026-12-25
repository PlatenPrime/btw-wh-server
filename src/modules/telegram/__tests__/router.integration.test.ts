import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../utils/telegram/sendMessageToPlaten.js", () => ({
  sendMessageToPlaten: vi.fn(),
}));
vi.mock("../../../utils/telegram/sendMessageToDefsChat.js", () => ({
  sendMessageToDefsChat: vi.fn(),
}));
vi.mock("../../../utils/telegram/sendMessageToAnalyticsChat.js", () => ({
  sendMessageToAnalyticsChat: vi.fn(),
}));
vi.mock("../../../utils/telegram/sendMessageToBTWChat.js", () => ({
  sendMessageToBTWChat: vi.fn(),
}));
vi.mock("../../../utils/telegram/sendMessageToKasaChat.js", () => ({
  sendMessageToKasaChat: vi.fn(),
}));
vi.mock("../../../utils/telegram/sendMessageToTGUser.js", () => ({
  sendMessageToTGUser: vi.fn(),
}));
vi.mock("../utils/delayMs.js", () => ({
  delayMs: vi.fn().mockResolvedValue(undefined),
}));

import { RoleType } from "../../../constants/roles.js";
import { createTestUser } from "../../../test/setup.js";
import app from "../../../test/utils/testApp.js";
import { sendMessageToBTWChat } from "../../../utils/telegram/sendMessageToBTWChat.js";
import { sendMessageToDefsChat } from "../../../utils/telegram/sendMessageToDefsChat.js";
import { sendMessageToKasaChat } from "../../../utils/telegram/sendMessageToKasaChat.js";
import { sendMessageToTGUser } from "../../../utils/telegram/sendMessageToTGUser.js";
import User from "../../auth/models/User.js";

const createAuthHeader = (role: RoleType = RoleType.ADMIN) => {
  const secret = process.env.JWT_SECRET || "test-jwt-secret-key-for-testing-only";
  const token = jwt.sign({ id: new mongoose.Types.ObjectId().toString(), role }, secret, {
    expiresIn: "1h",
  });
  return { Authorization: `Bearer ${token}` };
};

describe("Telegram router integration", () => {
  beforeEach(async () => {
    await User.deleteMany({});
    vi.mocked(sendMessageToDefsChat).mockReset().mockResolvedValue(undefined);
    vi.mocked(sendMessageToBTWChat).mockReset().mockResolvedValue(undefined);
    vi.mocked(sendMessageToKasaChat).mockReset().mockResolvedValue(undefined);
    vi.mocked(sendMessageToTGUser).mockReset().mockResolvedValue(undefined);
  });

  describe("GET /api/telegram/destinations", () => {
    it("401 without auth token", async () => {
      await request(app).get("/api/telegram/destinations").expect(401);
    });

    it("403 for USER and EDITOR", async () => {
      await request(app)
        .get("/api/telegram/destinations")
        .set(createAuthHeader(RoleType.USER))
        .expect(403);
      await request(app)
        .get("/api/telegram/destinations")
        .set(createAuthHeader(RoleType.EDITOR))
        .expect(403);
    });

    it("200 returns destinations without secrets for ADMIN", async () => {
      const response = await request(app)
        .get("/api/telegram/destinations")
        .set(createAuthHeader(RoleType.ADMIN))
        .expect(200);

      expect(response.body.message).toBe("Telegram destinations retrieved successfully");
      expect(response.body.data).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ key: "platen", requiresUsername: false }),
          expect.objectContaining({ key: "kasa", requiresUsername: false }),
          expect.objectContaining({ key: "user", requiresUsername: true }),
        ]),
      );
      expect(JSON.stringify(response.body)).not.toMatch(/CHAT_ID|chatId|-100/);
    });
  });

  describe("POST /api/telegram/send", () => {
    it("401 without auth token", async () => {
      await request(app)
        .post("/api/telegram/send")
        .send({ destination: "defs", message: "hello" })
        .expect(401);
    });

    it("403 for USER", async () => {
      await request(app)
        .post("/api/telegram/send")
        .set(createAuthHeader(RoleType.USER))
        .send({ destination: "defs", message: "hello" })
        .expect(403);
    });

    it("400 when validation fails", async () => {
      await request(app)
        .post("/api/telegram/send")
        .set(createAuthHeader(RoleType.ADMIN))
        .send({ destination: "defs", message: "   " })
        .expect(400);
      expect(sendMessageToDefsChat).not.toHaveBeenCalled();
    });

    it("200 sends warehouse message for ADMIN", async () => {
      const response = await request(app)
        .post("/api/telegram/send")
        .set(createAuthHeader(RoleType.ADMIN))
        .send({ destination: "warehouse", message: "на склад" })
        .expect(200);

      expect(response.body.data).toEqual({ destination: "warehouse", chunkCount: 1 });
      expect(sendMessageToBTWChat).toHaveBeenCalledWith("на склад");
    });

    it("200 sends kasa message for PRIME", async () => {
      await request(app)
        .post("/api/telegram/send")
        .set(createAuthHeader(RoleType.PRIME))
        .send({ destination: "kasa", message: "на кассу" })
        .expect(200);
      expect(sendMessageToKasaChat).toHaveBeenCalledWith("на кассу");
    });

    it("404 when username is unknown", async () => {
      await request(app)
        .post("/api/telegram/send")
        .set(createAuthHeader(RoleType.ADMIN))
        .send({ destination: "user", message: "hello", username: "ghost" })
        .expect(404);
      expect(sendMessageToTGUser).not.toHaveBeenCalled();
    });

    it("400 when user has no telegram", async () => {
      await createTestUser({ username: "notelega" });
      await request(app)
        .post("/api/telegram/send")
        .set(createAuthHeader(RoleType.ADMIN))
        .send({ destination: "user", message: "hello", username: "notelega" })
        .expect(400);
      expect(sendMessageToTGUser).not.toHaveBeenCalled();
    });

    it("200 sends to resolved user telegram", async () => {
      await createTestUser({ username: "worker", telegram: "@worker" });
      const response = await request(app)
        .post("/api/telegram/send")
        .set(createAuthHeader(RoleType.ADMIN))
        .send({ destination: "user", message: "hello <b>", username: "worker" })
        .expect(200);

      expect(response.body.data).toEqual({
        destination: "user",
        chunkCount: 1,
        username: "worker",
      });
      expect(sendMessageToTGUser).toHaveBeenCalledWith("hello &lt;b&gt;", "@worker");
    });
  });
});
