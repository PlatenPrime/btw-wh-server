import { Request, Response } from "express";
import { putClientSkuSliceSchema } from "./schemas/putClientSkuSliceSchema.js";
import { putClientSkuSliceUtil } from "../put-air-client-sku-slice/utils/putAirClientSkuSliceUtil.js";

/**
 * @desc    Дозаполнение сегодняшнего среза client-ingest из HTML (+ cart для Prom)
 * @route   PUT /api/sku-slices/client/:konkName/sku/:skuId
 */
export const putClientSkuSliceController = async (req: Request, res: Response): Promise<void> => {
  const parseResult = putClientSkuSliceSchema.safeParse({
    konkName: req.params.konkName,
    skuId: req.params.skuId,
    sourceUrl: req.body?.sourceUrl,
    html: req.body?.html,
    cart: req.body?.cart,
    date: req.body?.date,
    httpStatus: req.body?.httpStatus,
  });
  if (!parseResult.success) {
    res.status(400).json({
      message: "Validation error",
      errors: parseResult.error.issues,
    });
    return;
  }

  const result = await putClientSkuSliceUtil(parseResult.data);

  if (!result.ok) {
    if (result.code === "SKU_NOT_FOUND") {
      res.status(404).json({ message: result.message });
      return;
    }
    if (result.code === "PARSE_FAILED" || result.code === "CART_REQUIRED") {
      res.status(422).json({ message: result.message, code: result.code });
      return;
    }
    res.status(400).json({ message: result.message, code: result.code });
    return;
  }

  res.status(200).json({
    message:
      result.status === "saved"
        ? "Client sku slice saved successfully"
        : "Client sku slice already valid, skipped",
    data: {
      status: result.status,
      date: result.date,
      productId: result.productId,
      stock: result.stock,
      price: result.price,
    },
  });
};
