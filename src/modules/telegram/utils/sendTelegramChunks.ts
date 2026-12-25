import { TELEGRAM_MESSAGE_CHUNK_DELAY_MS } from "../../../utils/telegram/chunkTelegramMessage.js";
import { delayMs } from "./delayMs.js";

export const sendTelegramChunks = async (
  chunks: string[],
  sendChunk: (chunk: string) => Promise<void>,
): Promise<void> => {
  for (let i = 0; i < chunks.length; i += 1) {
    const chunk = chunks[i];
    if (chunk !== undefined) {
      await sendChunk(chunk);
    }
    if (i < chunks.length - 1) {
      await delayMs(TELEGRAM_MESSAGE_CHUNK_DELAY_MS);
    }
  }
};
