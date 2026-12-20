import { z } from "zod";
import { boxArtikulSchema } from "../../../utils/boxFieldSchemas.js";

export const getBoxesByArtikulSchema = z.object({
  artikul: boxArtikulSchema,
});

export type GetBoxesByArtikulInput = z.infer<typeof getBoxesByArtikulSchema>;
