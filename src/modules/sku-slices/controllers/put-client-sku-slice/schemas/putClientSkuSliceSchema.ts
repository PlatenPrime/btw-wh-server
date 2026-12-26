import mongoose from "mongoose";
import { z } from "zod";
import { AIR_CLIENT_HTML_MAX_CHARS } from "../../../constants/airClientSlice.js";
import { isClientSliceIngestKonk } from "../../../../slices/config/clientIngestKonks.js";
import { dateStringSchema } from "../../../../sku-reporting/schemas/dateSchema.js";

const cartSchema = z.object({
  quantity: z.number().finite().nonnegative(),
  graphqlPrice: z.number().finite().nonnegative().nullable(),
});

export const putClientSkuSliceSchema = z.object({
  konkName: z
    .string()
    .trim()
    .min(1)
    .refine((val) => isClientSliceIngestKonk(val), {
      message: "Unsupported client ingest konk",
    }),
  skuId: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: "Invalid sku ID format",
  }),
  sourceUrl: z.string().url(),
  html: z
    .string()
    .min(1, "html is required")
    .max(AIR_CLIENT_HTML_MAX_CHARS, "html exceeds maximum length"),
  cart: cartSchema.optional(),
  date: dateStringSchema.optional(),
  httpStatus: z.number().int().min(100).max(599).optional(),
});

export type PutClientSkuSliceSchemaInput = z.infer<typeof putClientSkuSliceSchema>;
