import { z } from "zod";
import { dateStringSchema } from "../../../../sku-reporting/schemas/dateSchema.js";

export const getClientPendingQuerySchema = z.object({
  date: dateStringSchema.optional(),
});

export type GetClientPendingQueryInput = z.infer<typeof getClientPendingQuerySchema>;
