import mongoose from "mongoose";
import { z } from "zod";
import { BOX_ARTIKUL_REGEX } from "../models/Box.js";

export const boxIdSchema = z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
  message: "Invalid box ID format",
});

export const boxArtikulSchema = z
  .string()
  .regex(BOX_ARTIKUL_REGEX, "Artikul must match format XXXX-XXXX");

export const boxBarcodesSchema = z
  .array(z.string().trim().min(1, "Barcode is required"))
  .min(1, "At least one barcode is required")
  .refine((items) => new Set(items).size === items.length, {
    message: "Barcodes must be unique",
  });

export const boxQuantsSchema = z
  .array(z.number().positive("Quant must be positive"))
  .min(1, "At least one quant is required")
  .refine((items) => new Set(items).size === items.length, {
    message: "Quants must be unique",
  });

export const boxBarcodeParamSchema = z.string().trim().min(1, "Barcode is required");
