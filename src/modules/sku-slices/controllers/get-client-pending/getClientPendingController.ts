import { Request, Response } from "express";
import { isClientSliceIngestKonk } from "../../../slices/config/clientIngestKonks.js";
import {
  ClientSliceDateNotAllowedError,
  getClientPendingUtil,
} from "../get-air-client-pending/utils/getAirClientPendingUtil.js";
import { getClientPendingQuerySchema } from "./schemas/getClientPendingQuerySchema.js";

/**
 * @desc    Очередь SKU client-ingest без валидного среза на открытый или предыдущий день
 * @route   GET /api/sku-slices/client/:konkName/pending
 */
export const getClientPendingController = async (req: Request, res: Response): Promise<void> => {
  const konkName = String(req.params.konkName ?? "").trim();
  if (!isClientSliceIngestKonk(konkName)) {
    res.status(400).json({ message: "Unsupported client ingest konk" });
    return;
  }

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
    const result = await getClientPendingUtil(konkName, new Date(), queryResult.data.date);

    res.status(200).json({
      message: "Client pending retrieved successfully",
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
