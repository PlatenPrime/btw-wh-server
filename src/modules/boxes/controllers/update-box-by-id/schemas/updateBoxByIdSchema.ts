import { z } from "zod";
import {
  boxArtikulSchema,
  boxBarcodesSchema,
  boxIdSchema,
  boxQuantsSchema,
} from "../../../utils/boxFieldSchemas.js";

export const updateBoxByIdSchema = z.object({
  id: boxIdSchema,
  artikul: boxArtikulSchema.optional(),
  barcodes: boxBarcodesSchema.optional(),
  quants: boxQuantsSchema.optional(),
});

export type UpdateBoxByIdInput = z.infer<typeof updateBoxByIdSchema>;
