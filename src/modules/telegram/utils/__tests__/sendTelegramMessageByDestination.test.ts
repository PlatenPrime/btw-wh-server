import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../utils/telegram/sendMessageToPlaten.js", () => ({
  sendMessageToPlaten: vi.fn(),
}));
vi.mock("../../../../utils/telegram/sendMessageToDefsChat.js", () => ({
  sendMessageToDefsChat: vi.fn(),
}));
vi.mock("../../../../utils/telegram/sendMessageToAnalyticsChat.js", () => ({
  sendMessageToAnalyticsChat: vi.fn(),
}));
vi.mock("../../../../utils/telegram/sendMessageToBTWChat.js", () => ({
  sendMessageToBTWChat: vi.fn(),
}));
vi.mock("../../../../utils/telegram/sendMessageToKasaChat.js", () => ({
  sendMessageToKasaChat: vi.fn(),
}));
vi.mock("../../../../utils/telegram/sendMessageToTGUser.js", () => ({
  sendMessageToTGUser: vi.fn(),
}));
vi.mock("../sendTelegramChunks.js", () => ({
  sendTelegramChunks: vi.fn(
    async (chunks: string[], sendChunk: (chunk: string) => Promise<void>) => {
      for (const chunk of chunks) {
        await sendChunk(chunk);
      }
    },
  ),
}));

import { TELEGRAM_MESSAGE_MAX_CHARS } from "../../../../utils/telegram/chunkTelegramMessage.js";
import { sendMessageToAnalyticsChat } from "../../../../utils/telegram/sendMessageToAnalyticsChat.js";
import { sendMessageToBTWChat } from "../../../../utils/telegram/sendMessageToBTWChat.js";
import { sendMessageToDefsChat } from "../../../../utils/telegram/sendMessageToDefsChat.js";
import { sendMessageToKasaChat } from "../../../../utils/telegram/sendMessageToKasaChat.js";
import { sendMessageToPlaten } from "../../../../utils/telegram/sendMessageToPlaten.js";
import { sendMessageToTGUser } from "../../../../utils/telegram/sendMessageToTGUser.js";
import { sendTelegramMessageByDestination } from "../sendTelegramMessageByDestination.js";

describe("sendTelegramMessageByDestination", () => {
  beforeEach(() => {
    vi.mocked(sendMessageToPlaten).mockReset().mockResolvedValue(undefined);
    vi.mocked(sendMessageToDefsChat).mockReset().mockResolvedValue(undefined);
    vi.mocked(sendMessageToAnalyticsChat).mockReset().mockResolvedValue(undefined);
    vi.mocked(sendMessageToBTWChat).mockReset().mockResolvedValue(undefined);
    vi.mocked(sendMessageToKasaChat).mockReset().mockResolvedValue(undefined);
    vi.mocked(sendMessageToTGUser).mockReset().mockResolvedValue(undefined);
  });

  it("sends warehouse messages as plain text", async () => {
    const chunkCount = await sendTelegramMessageByDestination({
      destination: "warehouse",
      message: "склад <ok>",
    });
    expect(chunkCount).toBe(1);
    expect(sendMessageToBTWChat).toHaveBeenCalledWith("склад <ok>");
    expect(sendMessageToPlaten).not.toHaveBeenCalled();
  });

  it("sends defs, analytics and kasa to their chats", async () => {
    await sendTelegramMessageByDestination({ destination: "defs", message: "defs" });
    await sendTelegramMessageByDestination({ destination: "analytics", message: "analytics" });
    await sendTelegramMessageByDestination({ destination: "kasa", message: "kasa" });
    expect(sendMessageToDefsChat).toHaveBeenCalledWith("defs");
    expect(sendMessageToAnalyticsChat).toHaveBeenCalledWith("analytics");
    expect(sendMessageToKasaChat).toHaveBeenCalledWith("kasa");
  });

  it("escapes HTML for platen", async () => {
    await sendTelegramMessageByDestination({
      destination: "platen",
      message: "a < b & c",
    });
    expect(sendMessageToPlaten).toHaveBeenCalledWith("a &lt; b &amp; c");
  });

  it("escapes HTML and uses telegram id for user", async () => {
    await sendTelegramMessageByDestination({
      destination: "user",
      message: "hi >",
      telegramId: "@worker",
    });
    expect(sendMessageToTGUser).toHaveBeenCalledWith("hi &gt;", "@worker");
  });

  it("returns chunk count for oversized text", async () => {
    const message = `${"a".repeat(TELEGRAM_MESSAGE_MAX_CHARS)}\ntail`;
    const chunkCount = await sendTelegramMessageByDestination({
      destination: "defs",
      message,
    });
    expect(chunkCount).toBeGreaterThan(1);
    expect(sendMessageToDefsChat).toHaveBeenCalledTimes(chunkCount);
  });

  it("propagates sender errors", async () => {
    vi.mocked(sendMessageToDefsChat).mockRejectedValueOnce(new Error("defs down"));
    await expect(
      sendTelegramMessageByDestination({ destination: "defs", message: "boom" }),
    ).rejects.toThrow("defs down");
  });
});
