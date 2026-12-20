import { Request, Response } from "express";
import { logModuleError } from "../../../../logging/logModuleError.js";
import { getBoxesByArtikulSchema } from "./schemas/getBoxesByArtikulSchema.js";
import { getBoxesByArtikulUtil } from "./utils/getBoxesByArtikulUtil.js";

/**
 * @desc    Получить коробки артикула
 * @route   GET /api/boxes/artikul/:artikul
 */
export const getBoxesByArtikulController = async (req: Request, res: Response): Promise<void> => {
  try {
    const { artikul } = req.params;
    const parseResult = getBoxesByArtikulSchema.safeParse({ artikul });
    if (!parseResult.success) {
      res.status(400).json({
        message: "Validation error",
        errors: parseResult.error.issues,
      });
      return;
    }

    const boxes = await getBoxesByArtikulUtil(parseResult.data.artikul);

    res.status(200).json({
      message: "Boxes retrieved successfully",
      data: boxes,
    });
  } catch (error) {
    logModuleError("boxes", error, "Error fetching boxes by artikul:");
    if (!res.headersSent) {
      res.status(500).json({
        message: "Server error",
        error: process.env.NODE_ENV === "development" ? error : undefined,
      });
    }
  }
};
