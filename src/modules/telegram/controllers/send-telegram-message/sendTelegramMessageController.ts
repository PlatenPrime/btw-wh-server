import { Request, Response } from "express";
import { logModuleError } from "../../../../logging/logModuleError.js";
import { createEventUtil } from "../../../events/utils/createEventUtil.js";
import { sendTelegramMessageSchema } from "./schemas/sendTelegramMessageSchema.js";
import { sendTelegramMessageUtil } from "./utils/sendTelegramMessageUtil.js";

const buildSendEventDescription = (params: {
  destination: string;
  messageLength: number;
  username?: string;
}): string => {
  const usernamePart = params.username ? `, username=${params.username}` : "";
  return `Надіслано telegram destination=${params.destination}, length=${params.messageLength}${usernamePart}`;
};

/**
 * @desc    Надіслати довільне повідомлення в обраний Telegram-чат
 * @route   POST /api/telegram/send
 */
export const sendTelegramMessageController = async (req: Request, res: Response): Promise<void> => {
  try {
    const parseResult = sendTelegramMessageSchema.safeParse(req.body);
    if (!parseResult.success) {
      res.status(400).json({
        message: "Validation error",
        errors: parseResult.error.issues,
      });
      return;
    }

    const result = await sendTelegramMessageUtil(parseResult.data);
    if (result.status === "user_not_found") {
      res.status(404).json({ message: "User not found" });
      return;
    }
    if (result.status === "telegram_missing") {
      res.status(400).json({ message: "User telegram is not set" });
      return;
    }

    if (req.user?.id) {
      await createEventUtil({
        userId: req.user.id,
        department: "telegram",
        type: "other",
        description: buildSendEventDescription({
          destination: result.destination,
          messageLength: parseResult.data.message.length,
          username: result.username,
        }),
      });
    }

    res.status(200).json({
      message: "Telegram message sent successfully",
      data: {
        destination: result.destination,
        chunkCount: result.chunkCount,
        ...(result.username ? { username: result.username } : {}),
      },
    });
  } catch (error) {
    logModuleError("telegram", error, "Error sending telegram message:");
    if (!res.headersSent) {
      res.status(500).json({
        message: "Server error",
        error: process.env.NODE_ENV === "development" ? error : undefined,
      });
    }
  }
};
