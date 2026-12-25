import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../utils/resolveUserTelegramByUsername.js", () => ({
  resolveUserTelegramByUsername: vi.fn(),
}));
vi.mock("../../../../utils/sendTelegramMessageByDestination.js", () => ({
  sendTelegramMessageByDestination: vi.fn(),
}));

import { resolveUserTelegramByUsername } from "../../../../utils/resolveUserTelegramByUsername.js";
import { sendTelegramMessageByDestination } from "../../../../utils/sendTelegramMessageByDestination.js";
import { sendTelegramMessageUtil } from "../sendTelegramMessageUtil.js";

describe("sendTelegramMessageUtil", () => {
  beforeEach(() => {
    vi.mocked(resolveUserTelegramByUsername).mockReset();
    vi.mocked(sendTelegramMessageByDestination).mockReset();
    vi.mocked(sendTelegramMessageByDestination).mockResolvedValue(1);
  });

  it("sends chat destination without user lookup", async () => {
    const result = await sendTelegramMessageUtil({
      destination: "warehouse",
      message: "hello",
    });
    expect(resolveUserTelegramByUsername).not.toHaveBeenCalled();
    expect(sendTelegramMessageByDestination).toHaveBeenCalledWith({
      destination: "warehouse",
      message: "hello",
    });
    expect(result).toEqual({
      status: "ok",
      destination: "warehouse",
      chunkCount: 1,
    });
  });

  it("resolves user telegram and sends to that id", async () => {
    vi.mocked(resolveUserTelegramByUsername).mockResolvedValue({
      status: "ok",
      telegram: "@worker",
    });
    vi.mocked(sendTelegramMessageByDestination).mockResolvedValue(2);

    const result = await sendTelegramMessageUtil({
      destination: "user",
      message: "hello",
      username: "worker",
    });

    expect(resolveUserTelegramByUsername).toHaveBeenCalledWith("worker");
    expect(sendTelegramMessageByDestination).toHaveBeenCalledWith({
      destination: "user",
      message: "hello",
      telegramId: "@worker",
    });
    expect(result).toEqual({
      status: "ok",
      destination: "user",
      chunkCount: 2,
      username: "worker",
    });
  });

  it("does not send when user is not found", async () => {
    vi.mocked(resolveUserTelegramByUsername).mockResolvedValue({ status: "user_not_found" });
    const result = await sendTelegramMessageUtil({
      destination: "user",
      message: "hello",
      username: "ghost",
    });
    expect(result).toEqual({ status: "user_not_found" });
    expect(sendTelegramMessageByDestination).not.toHaveBeenCalled();
  });

  it("does not send when user has no telegram", async () => {
    vi.mocked(resolveUserTelegramByUsername).mockResolvedValue({ status: "telegram_missing" });
    const result = await sendTelegramMessageUtil({
      destination: "user",
      message: "hello",
      username: "notelega",
    });
    expect(result).toEqual({ status: "telegram_missing" });
    expect(sendTelegramMessageByDestination).not.toHaveBeenCalled();
  });
});
