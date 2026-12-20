import { Request, Response } from "express";
import { logModuleError } from "../../../../logging/logModuleError.js";
import { getAllBoxesUtil } from "./utils/getAllBoxesUtil.js";

/**
 * @desc    Получить всю коллекцию коробок
 * @route   GET /api/boxes/all
 */
export const getAllBoxesController = async (req: Request, res: Response): Promise<void> => {
  try {
    const boxes = await getAllBoxesUtil();
    res.status(200).json({
      message: "Boxes retrieved successfully",
      data: boxes,
    });
  } catch (error) {
    logModuleError("boxes", error, "Error fetching all boxes:");
    if (!res.headersSent) {
      res.status(500).json({
        message: "Server error",
        error: process.env.NODE_ENV === "development" ? error : undefined,
      });
    }
  }
};
