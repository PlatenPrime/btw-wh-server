import type { SendTelegramMessageInput } from "../schemas/sendTelegramMessageSchema.js";
import { resolveUserTelegramByUsername } from "../../../utils/resolveUserTelegramByUsername.js";
import { sendTelegramMessageByDestination } from "../../../utils/sendTelegramMessageByDestination.js";

export type SendTelegramMessageUtilResult =
  | {
      status: "ok";
      destination: SendTelegramMessageInput["destination"];
      chunkCount: number;
      username?: string;
    }
  | { status: "user_not_found" }
  | { status: "telegram_missing" };

export const sendTelegramMessageUtil = async (
  input: SendTelegramMessageInput,
): Promise<SendTelegramMessageUtilResult> => {
  if (input.destination === "user") {
    const resolved = await resolveUserTelegramByUsername(input.username);
    if (resolved.status !== "ok") {
      return resolved;
    }

    const chunkCount = await sendTelegramMessageByDestination({
      destination: "user",
      message: input.message,
      telegramId: resolved.telegram,
    });

    return {
      status: "ok",
      destination: "user",
      chunkCount,
      username: input.username,
    };
  }

  const chunkCount = await sendTelegramMessageByDestination({
    destination: input.destination,
    message: input.message,
  });

  return {
    status: "ok",
    destination: input.destination,
    chunkCount,
  };
};
