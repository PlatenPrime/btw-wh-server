import { Request, Response } from "express";
import { logModuleError } from "../../../../logging/logModuleError.js";
import { createEventUtil } from "../../../events/utils/createEventUtil.js";
import { updateBoxByIdSchema } from "./schemas/updateBoxByIdSchema.js";
import { updateBoxByIdUtil } from "./utils/updateBoxByIdUtil.js";

/**
 * @desc    Обновить коробку по id
 * @route   PATCH /api/boxes/id/:id
 */
export const updateBoxByIdController = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { artikul, barcodes, quants } = req.body;
    const parseResult = updateBoxByIdSchema.safeParse({
      id,
      artikul,
      barcodes,
      quants,
    });
    if (!parseResult.success) {
      res.status(400).json({
        message: "Validation error",
        errors: parseResult.error.issues,
      });
      return;
    }

    const result = await updateBoxByIdUtil({
      id: parseResult.data.id,
      artikul: parseResult.data.artikul,
      barcodes: parseResult.data.barcodes,
      quants: parseResult.data.quants,
    });
    if (result.status === "not_found") {
      res.status(404).json({ message: "Box not found" });
      return;
    }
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
        type: "edit",
        description: `Оновлено коробку id=${result.box._id}, artikul=${result.box.artikul}`,
      });
    }

    res.status(200).json({
      message: "Box updated successfully",
      data: result.box,
    });
  } catch (error) {
    logModuleError("boxes", error, "Error updating box:");
    if (!res.headersSent) {
      res.status(500).json({
        message: "Server error",
        error: process.env.NODE_ENV === "development" ? error : undefined,
      });
    }
  }
};
