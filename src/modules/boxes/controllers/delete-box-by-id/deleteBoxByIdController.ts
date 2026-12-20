import { Request, Response } from "express";
import { logModuleError } from "../../../../logging/logModuleError.js";
import { createEventUtil } from "../../../events/utils/createEventUtil.js";
import { deleteBoxByIdSchema } from "./schemas/deleteBoxByIdSchema.js";
import { deleteBoxByIdUtil } from "./utils/deleteBoxByIdUtil.js";

/**
 * @desc    Удалить коробку по id
 * @route   DELETE /api/boxes/id/:id
 * @access  ADMIN
 */
export const deleteBoxByIdController = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const parseResult = deleteBoxByIdSchema.safeParse({ id });
    if (!parseResult.success) {
      res.status(400).json({
        message: "Validation error",
        errors: parseResult.error.issues,
      });
      return;
    }

    const box = await deleteBoxByIdUtil(parseResult.data.id);
    if (!box) {
      res.status(404).json({ message: "Box not found" });
      return;
    }

    if (req.user?.id) {
      await createEventUtil({
        userId: req.user.id,
        department: "boxes",
        type: "delete",
        description: `Видалено коробку id=${box._id}, artikul=${box.artikul}`,
      });
    }

    res.status(200).json({
      message: "Box deleted successfully",
    });
  } catch (error) {
    logModuleError("boxes", error, "Error deleting box:");
    if (!res.headersSent) {
      res.status(500).json({
        message: "Server error",
        error: process.env.NODE_ENV === "development" ? error : undefined,
      });
    }
  }
};
