import { Request, Response } from "express";
import { logModuleError } from "../../../../logging/logModuleError.js";
import { createEventUtil } from "../../../events/utils/createEventUtil.js";
import { createBoxSchema } from "./schemas/createBoxSchema.js";
import { createBoxUtil } from "./utils/createBoxUtil.js";

/**
 * @desc    Создать коробку
 * @route   POST /api/boxes
 */
export const createBoxController = async (req: Request, res: Response): Promise<void> => {
  try {
    const parseResult = createBoxSchema.safeParse(req.body);
    if (!parseResult.success) {
      res.status(400).json({
        message: "Validation error",
        errors: parseResult.error.issues,
      });
      return;
    }

    const result = await createBoxUtil(parseResult.data);
    if (result.status === "art_not_found") {
      res.status(404).json({ message: "Art not found" });
      return;
    }
    if (result.status === "barcode_conflict") {
      res.status(409).json({ message: "Barcode already exists" });
      return;
    }

    if (req.user?.id) {
      await createEventUtil({
        userId: req.user.id,
        department: "boxes",
        type: "create",
        description: `Створено коробку artikul=${result.box.artikul}, barcodes=${result.box.barcodes.join(",")}`,
      });
    }

    res.status(201).json({
      message: "Box created successfully",
      data: result.box,
    });
  } catch (error) {
    logModuleError("boxes", error, "Error creating box:");
    if (!res.headersSent) {
      res.status(500).json({
        message: "Server error",
        error: process.env.NODE_ENV === "development" ? error : undefined,
      });
    }
  }
};
