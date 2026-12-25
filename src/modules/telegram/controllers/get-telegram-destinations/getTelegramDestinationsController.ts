import { Request, Response } from "express";
import { logModuleError } from "../../../../logging/logModuleError.js";
import { getTelegramDestinationsUtil } from "./utils/getTelegramDestinationsUtil.js";

/**
 * @desc    Список доступних Telegram-призначень для ручної відправки
 * @route   GET /api/telegram/destinations
 */
export const getTelegramDestinationsController = async (
  _req: Request,
  res: Response,
): Promise<void> => {
  try {
    const destinations = getTelegramDestinationsUtil();
    res.status(200).json({
      message: "Telegram destinations retrieved successfully",
      data: destinations,
    });
  } catch (error) {
    logModuleError("telegram", error, "Error fetching telegram destinations:");
    if (!res.headersSent) {
      res.status(500).json({
        message: "Server error",
        error: process.env.NODE_ENV === "development" ? error : undefined,
      });
    }
  }
};
