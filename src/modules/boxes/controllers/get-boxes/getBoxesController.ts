import { Request, Response } from "express";
import { logModuleError } from "../../../../logging/logModuleError.js";
import { getBoxesQuerySchema } from "./schemas/getBoxesSchema.js";
import { getBoxesUtil } from "./utils/getBoxesUtil.js";

/**
 * @desc    Получить список коробок с пагинацией и поиском
 * @route   GET /api/boxes
 */
export const getBoxesController = async (req: Request, res: Response): Promise<void> => {
  try {
    const parseResult = getBoxesQuerySchema.safeParse(req.query);
    if (!parseResult.success) {
      res.status(400).json({
        message: "Invalid query parameters",
        errors: parseResult.error.issues,
      });
      return;
    }

    const result = await getBoxesUtil(parseResult.data);

    res.status(200).json({
      message: "Boxes retrieved successfully",
      data: result.boxes,
      pagination: result.pagination,
    });
  } catch (error) {
    logModuleError("boxes", error, "Error fetching boxes:");
    if (!res.headersSent) {
      res.status(500).json({
        message: "Server error",
        error: process.env.NODE_ENV === "development" ? error : undefined,
      });
    }
  }
};
