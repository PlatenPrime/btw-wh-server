import { z } from "zod";
import { boxBarcodeParamSchema } from "../../../utils/boxFieldSchemas.js";

export const getBoxByBarcodeSchema = z.object({
  barcode: boxBarcodeParamSchema,
});

export type GetBoxByBarcodeInput = z.infer<typeof getBoxByBarcodeSchema>;
