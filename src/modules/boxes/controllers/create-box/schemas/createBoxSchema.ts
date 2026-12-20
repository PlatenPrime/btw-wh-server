import { z } from "zod";
import {
  boxArtikulSchema,
  boxBarcodesSchema,
  boxQuantsSchema,
} from "../../../utils/boxFieldSchemas.js";

export const createBoxSchema = z.object({
  artikul: boxArtikulSchema,
  barcodes: boxBarcodesSchema,
  quants: boxQuantsSchema,
});

export type CreateBoxInput = z.infer<typeof createBoxSchema>;
