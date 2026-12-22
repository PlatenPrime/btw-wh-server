import mongoose from "mongoose";
import { z } from "zod";
import { AIR_CLIENT_HTML_MAX_CHARS } from "../../../../sku-slices/constants/airClientSlice.js";
import { isPromUaCompanySiteKonk } from "../../../../slices/config/promUaCompanySiteKonks.js";

export const postPromUaClientFillPageSchema = z.object({
  konkName: z
    .string()
    .trim()
    .min(1)
    .refine((val) => isPromUaCompanySiteKonk(val), {
      message: "Unsupported Prom client fill konk",
    }),
  id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: "Invalid skugr ID format",
  }),
  sourceUrl: z.string().url(),
  pageUrl: z.string().url(),
  html: z
    .string()
    .min(1, "html is required")
    .max(AIR_CLIENT_HTML_MAX_CHARS, "html exceeds maximum length"),
});

export type PostPromUaClientFillPageInput = z.infer<typeof postPromUaClientFillPageSchema>;
