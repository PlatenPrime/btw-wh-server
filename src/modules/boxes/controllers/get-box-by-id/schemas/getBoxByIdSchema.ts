import { z } from "zod";
import { boxIdSchema } from "../../../utils/boxFieldSchemas.js";

export const getBoxByIdSchema = z.object({
  id: boxIdSchema,
});

export type GetBoxByIdInput = z.infer<typeof getBoxByIdSchema>;
