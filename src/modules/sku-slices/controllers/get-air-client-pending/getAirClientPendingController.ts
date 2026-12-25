import { Request, Response } from "express";
import { getClientPendingQuerySchema } from "../get-client-pending/schemas/getClientPendingQuerySchema.js";
import {
  ClientSliceDateNotAllowedError,
  getAirClientPendingUtil,
} from "./utils/getAirClientPendingUtil.js";

/**
 * @desc    Очередь Air SKU без валидного среза на открытый или предыдущий день
 * @route   GET /api/sku-slices/client/air/pending
 */
export const getAirClientPendingController = async (req: Request, res: Response): Promise<void> => {
  const queryResult = getClientPendingQuerySchema.safeParse({
    date: typeof req.query.date === "string" ? req.query.date : undefined,
  });
  if (!queryResult.success) {
    res.status(400).json({
      message: "Validation error",
      errors: queryResult.error.issues,
    });
    return;
  }

  try {
    const result = await getAirClientPendingUtil(new Date(), queryResult.data.date);

    res.status(200).json({
      message: "Air client pending retrieved successfully",
      data: {
        date: result.date,
        items: result.items,
        rotation: result.rotation,
      },
    });
  } catch (error) {
    if (error instanceof ClientSliceDateNotAllowedError) {
      res.status(400).json({ message: error.message, code: error.code });
      return;
    }
    throw error;
  }
};
