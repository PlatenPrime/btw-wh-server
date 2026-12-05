import type { Request, Response } from "express";
import { logModuleError } from "../../../../logging/logModuleError.js";
import { createApiTaskUtil } from "../../../apitasks/controllers/create-api-task/utils/createApiTaskUtil.js";
import { patchSkuSliceByDateSchema } from "./schemas/patchSkuSliceByDateSchema.js";

/**
 * @desc    Ручная запись stock/price SKU в срез на дату, диапазон или массив периодов (ApiTask)
 * @route   PATCH /api/sku-slices/sku/:skuId
 */
export const patchSkuSliceByDateController = async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.user?.id || !req.user.role) {
      res.status(401).json({
        message: "Не авторизовано: дані користувача відсутні",
      });
      return;
    }

    const body = req.body ?? {};
    const payload: Record<string, unknown> = {
      skuId: req.params.skuId,
      stock: body.stock,
      price: body.price,
    };
    if (body.date !== undefined) payload.date = body.date;
    if (body.dateFrom !== undefined) payload.dateFrom = body.dateFrom;
    if (body.dateTo !== undefined) payload.dateTo = body.dateTo;
    if (body.periods !== undefined) payload.periods = body.periods;

    const parseResult = patchSkuSliceByDateSchema.safeParse(payload);
    if (!parseResult.success) {
      res.status(400).json({
        message: "Validation error",
        errors: parseResult.error.issues,
      });
      return;
    }

    const result = await createApiTaskUtil({
      kind: "sku-slices.patch-by-date",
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
    logModuleError("sku-slices", error, "Error enqueueing sku-slices patch-by-date");
    if (!res.headersSent) {
      res.status(500).json({ message: "Server error" });
    }
  }
};
