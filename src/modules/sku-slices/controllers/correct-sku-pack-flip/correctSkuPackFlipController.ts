import type { Request, Response } from "express";
import { logModuleError } from "../../../../logging/logModuleError.js";
import { createApiTaskUtil } from "../../../apitasks/controllers/create-api-task/utils/createApiTaskUtil.js";
import { correctSkuPackFlipSchema } from "./schemas/correctSkuPackFlipSchema.js";

/**
 * @desc    Постановка ApiTask коррекции pack-flip одного SKU по подтверждённым якорям
 * @route   POST /api/sku-slices/sku/:skuId/correct-pack-flip
 */
export const correctSkuPackFlipController = async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.user?.id || !req.user.role) {
      res.status(401).json({
        message: "Не авторизовано: дані користувача відсутні",
      });
      return;
    }

    const parseResult = correctSkuPackFlipSchema.safeParse({
      skuId: req.params.skuId,
      anchorDates: req.body?.anchorDates,
    });
    if (!parseResult.success) {
      res.status(400).json({
        message: "Validation error",
        errors: parseResult.error.issues,
      });
      return;
    }

    const result = await createApiTaskUtil({
      kind: "sku-slices.pack-flip.correct",
      params: parseResult.data as Record<string, unknown>,
      userId: req.user.id,
      userRole: req.user.role,
    });

    if (!result.ok) {
      res.status(result.status).json({
        message: result.message,
        ...("errors" in result && result.errors ? { errors: result.errors } : {}),
      });
      return;
    }

    res.status(202).json({
      message: "Api task accepted",
      data: result.data,
    });
  } catch (error) {
    logModuleError("sku-slices", error, "Error enqueueing sku-slices pack-flip correct");
    if (!res.headersSent) {
      res.status(500).json({ message: "Server error" });
    }
  }
};
