import { z } from "zod";
import { boxIdSchema } from "../../../utils/boxFieldSchemas.js";

export const deleteBoxByIdSchema = z.object({
  id: boxIdSchema,
});

export type DeleteBoxByIdInput = z.infer<typeof deleteBoxByIdSchema>;
