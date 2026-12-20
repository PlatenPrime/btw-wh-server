import { Request, Response } from "express";
import { logModuleError } from "../../../../logging/logModuleError.js";
import { getBoxByBarcodeSchema } from "./schemas/getBoxByBarcodeSchema.js";
import { getBoxByBarcodeUtil } from "./utils/getBoxByBarcodeUtil.js";

/**
 * @desc    Получить коробку по штрихкоду
 * @route   GET /api/boxes/bar/:barcode
 */
export const getBoxByBarcodeController = async (req: Request, res: Response): Promise<void> => {
  try {
    const { barcode } = req.params;
    const parseResult = getBoxByBarcodeSchema.safeParse({ barcode });
    if (!parseResult.success) {
      res.status(400).json({
        message: "Validation error",
        errors: parseResult.error.issues,
      });
      return;
    }

    const box = await getBoxByBarcodeUtil(parseResult.data.barcode);
    if (!box) {
      res.status(404).json({ message: "Box not found" });
      return;
    }

    res.status(200).json({
      message: "Box retrieved successfully",
      data: box,
    });
  } catch (error) {
    logModuleError("boxes", error, "Error fetching box by barcode:");
    if (!res.headersSent) {
      res.status(500).json({
        message: "Server error",
        error: process.env.NODE_ENV === "development" ? error : undefined,
      });
    }
  }
};
