import { Request, Response } from "express";
import { logModuleError } from "../../../../logging/logModuleError.js";
import { getBoxByIdSchema } from "./schemas/getBoxByIdSchema.js";
import { getBoxByIdUtil } from "./utils/getBoxByIdUtil.js";

/**
 * @desc    Получить коробку по id
 * @route   GET /api/boxes/id/:id
 */
export const getBoxByIdController = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const parseResult = getBoxByIdSchema.safeParse({ id });
    if (!parseResult.success) {
      res.status(400).json({
        message: "Validation error",
        errors: parseResult.error.issues,
      });
      return;
    }

    const box = await getBoxByIdUtil(parseResult.data.id);
    if (!box) {
      res.status(404).json({ message: "Box not found" });
      return;
    }

    res.status(200).json({
      message: "Box retrieved successfully",
      data: box,
    });
  } catch (error) {
    logModuleError("boxes", error, "Error fetching box by id:");
    if (!res.headersSent) {
      res.status(500).json({
        message: "Server error",
        error: process.env.NODE_ENV === "development" ? error : undefined,
      });
    }
  }
};
