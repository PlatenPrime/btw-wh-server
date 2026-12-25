import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../delayMs.js", () => ({
  delayMs: vi.fn(),
}));

import { TELEGRAM_MESSAGE_CHUNK_DELAY_MS } from "../../../../utils/telegram/chunkTelegramMessage.js";
import { delayMs } from "../delayMs.js";
import { sendTelegramChunks } from "../sendTelegramChunks.js";

describe("sendTelegramChunks", () => {
  beforeEach(() => {
    vi.mocked(delayMs).mockReset();
    vi.mocked(delayMs).mockResolvedValue(undefined);
  });

  it("sends a single chunk without delay", async () => {
    const sendChunk = vi.fn().mockResolvedValue(undefined);
    await sendTelegramChunks(["only"], sendChunk);
    expect(sendChunk).toHaveBeenCalledOnce();
    expect(sendChunk).toHaveBeenCalledWith("only");
    expect(delayMs).not.toHaveBeenCalled();
  });

  it("sends chunks sequentially and delays between them", async () => {
    const sendChunk = vi.fn().mockResolvedValue(undefined);
    await sendTelegramChunks(["one", "two"], sendChunk);
    expect(sendChunk).toHaveBeenNthCalledWith(1, "one");
    expect(sendChunk).toHaveBeenNthCalledWith(2, "two");
    expect(delayMs).toHaveBeenCalledOnce();
    expect(delayMs).toHaveBeenCalledWith(TELEGRAM_MESSAGE_CHUNK_DELAY_MS);
  });

  it("skips undefined chunk slots", async () => {
    const sendChunk = vi.fn().mockResolvedValue(undefined);
    await sendTelegramChunks(["one", undefined as unknown as string, "three"], sendChunk);
    expect(sendChunk).toHaveBeenCalledTimes(2);
    expect(sendChunk).toHaveBeenNthCalledWith(1, "one");
    expect(sendChunk).toHaveBeenNthCalledWith(2, "three");
  });

  it("propagates sender errors and stops", async () => {
    const sendChunk = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("tg fail"));
    await expect(sendTelegramChunks(["one", "two", "three"], sendChunk)).rejects.toThrow("tg fail");
    expect(sendChunk).toHaveBeenCalledTimes(2);
  });
});
