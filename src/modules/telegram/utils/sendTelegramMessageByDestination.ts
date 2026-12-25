import { sendMessageToAnalyticsChat } from "../../../utils/telegram/sendMessageToAnalyticsChat.js";
import { sendMessageToBTWChat } from "../../../utils/telegram/sendMessageToBTWChat.js";
import { sendMessageToDefsChat } from "../../../utils/telegram/sendMessageToDefsChat.js";
import { sendMessageToKasaChat } from "../../../utils/telegram/sendMessageToKasaChat.js";
import { sendMessageToPlaten } from "../../../utils/telegram/sendMessageToPlaten.js";
import { sendMessageToTGUser } from "../../../utils/telegram/sendMessageToTGUser.js";
import { chunkTelegramMessage } from "../../../utils/telegram/chunkTelegramMessage.js";
import {
  TELEGRAM_HTML_DESTINATIONS,
  type TelegramChatDestination,
  type TelegramDestination,
} from "../constants/telegramDestinations.js";
import { escapeTelegramHtml } from "./escapeTelegramHtml.js";
import { sendTelegramChunks } from "./sendTelegramChunks.js";

export type SendTelegramMessageByDestinationInput =
  | { destination: TelegramChatDestination; message: string }
  | { destination: "user"; message: string; telegramId: string };

const sendChunkToChatDestination = async (
  destination: TelegramChatDestination,
  chunk: string,
): Promise<void> => {
  switch (destination) {
    case "platen":
      await sendMessageToPlaten(chunk);
      return;
    case "defs":
      await sendMessageToDefsChat(chunk);
      return;
    case "analytics":
      await sendMessageToAnalyticsChat(chunk);
      return;
    case "warehouse":
      await sendMessageToBTWChat(chunk);
      return;
    case "kasa":
      await sendMessageToKasaChat(chunk);
      return;
    default: {
      const exhaustive: never = destination;
      throw new Error(`Unsupported telegram destination: ${String(exhaustive)}`);
    }
  }
};

const prepareTelegramMessage = (destination: TelegramDestination, message: string): string => {
  if (TELEGRAM_HTML_DESTINATIONS.has(destination)) {
    return escapeTelegramHtml(message);
  }
  return message;
};

export const sendTelegramMessageByDestination = async (
  input: SendTelegramMessageByDestinationInput,
): Promise<number> => {
  const prepared = prepareTelegramMessage(input.destination, input.message);
  const chunks = chunkTelegramMessage(prepared);

  await sendTelegramChunks(chunks, async (chunk) => {
    if (input.destination === "user") {
      await sendMessageToTGUser(chunk, input.telegramId);
      return;
    }
    await sendChunkToChatDestination(input.destination, chunk);
  });

  return chunks.length;
};
