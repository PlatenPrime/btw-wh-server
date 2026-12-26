import mongoose from "mongoose";
import { z } from "zod";
import { dateStringSchema } from "../../../../sku-reporting/schemas/dateSchema.js";

const skuIdSchema = z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
  message: "Invalid sku ID format",
});

const ymdSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD");

function parseAnchorDates(raw: unknown): string[] | undefined {
  if (raw === undefined || raw === null || raw === "") return undefined;
  const parts = Array.isArray(raw)
    ? raw.flatMap((item) => String(item).split(","))
    : String(raw).split(",");
  const dates = [...new Set(parts.map((part) => part.trim()).filter(Boolean))];
  return dates;
}

export const getSkuPackFlipPreviewSchema = z
  .object({
    skuId: skuIdSchema,
    dateFrom: dateStringSchema.optional(),
    dateTo: dateStringSchema.optional(),
    anchorDates: z.preprocess(parseAnchorDates, z.array(ymdSchema).optional()),
  })
  .refine(
    (data) => {
      if (!data.dateFrom || !data.dateTo) return true;
      return data.dateFrom.getTime() <= data.dateTo.getTime();
    },
    {
      message: "dateFrom must be before or equal to dateTo",
      path: ["dateTo"],
    },
  );

export type GetSkuPackFlipPreviewInput = z.infer<typeof getSkuPackFlipPreviewSchema>;
