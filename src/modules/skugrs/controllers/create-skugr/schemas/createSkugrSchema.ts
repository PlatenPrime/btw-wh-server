import mongoose from "mongoose";
import { z } from "zod";
import { skugrPageUrlSchema } from "../../../schemas/skugrPageUrlSchema.js";

const objectIdString = z
  .string()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), { message: "Invalid sku ID format" });

export const createSkugrSchema = z.object({
  konkName: z.string().min(1, "KonkName is required"),
  prodName: z.string().min(1, "ProdName is required"),
  title: z.string().min(1, "Title is required"),
  url: z.string().url("Url must be a valid URL"),
  pageUrl: skugrPageUrlSchema.optional().default(""),
  skus: z.array(objectIdString).default([]),
});

export type CreateSkugrInput = z.infer<typeof createSkugrSchema>;
