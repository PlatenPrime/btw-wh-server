import mongoose from "mongoose";
import { z } from "zod";

const skuIdSchema = z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
  message: "Invalid sku ID format",
});

const ymdSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD");

export const correctSkuPackFlipSchema = z
  .object({
    skuId: skuIdSchema,
    anchorDates: z.array(ymdSchema).min(1, "anchorDates is required"),
  })
  .strict();

export type CorrectSkuPackFlipInput = z.infer<typeof correctSkuPackFlipSchema>;
