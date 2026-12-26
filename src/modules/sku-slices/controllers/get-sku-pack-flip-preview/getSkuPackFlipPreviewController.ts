import { Request, Response } from "express";
import { previewSkuPackFlipUtil } from "../../utils/previewSkuPackFlipUtil.js";
import { getSkuPackFlipPreviewSchema } from "./schemas/getSkuPackFlipPreviewSchema.js";

/**
 * @desc    Preview pack-flip коррекции одного SKU по полной истории
 * @route   GET /api/sku-slices/sku/:skuId/pack-flips
 */
export const getSkuPackFlipPreviewController = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const parseResult = getSkuPackFlipPreviewSchema.safeParse({
    skuId: req.params.skuId,
    dateFrom: req.query.dateFrom,
    dateTo: req.query.dateTo,
    anchorDates: req.query.anchorDates,
  });
  if (!parseResult.success) {
    res.status(400).json({
      message: "Validation error",
      errors: parseResult.error.issues,
    });
    return;
  }

  const result = await previewSkuPackFlipUtil({
    skuId: parseResult.data.skuId,
    dateFrom: parseResult.data.dateFrom,
    dateTo: parseResult.data.dateTo,
    anchorDates: parseResult.data.anchorDates,
  });
  if (!result.ok) {
    res.status(404).json({ message: result.message });
    return;
  }

  const { ok: _ok, ...data } = result;
  res.status(200).json({
    message: "Sku pack-flip preview retrieved successfully",
    data,
  });
};
