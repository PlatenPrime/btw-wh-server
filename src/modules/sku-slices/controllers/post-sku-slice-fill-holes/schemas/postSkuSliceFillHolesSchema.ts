import { z } from "zod";
import { dateStringSchema } from "../../../../sku-reporting/schemas/dateSchema.js";
import { toSliceDate } from "../../../../../utils/sliceDate.js";
import { isInactiveCompetitor } from "../../../../slices/config/inactiveCompetitors.js";

/** HTTP body (YYYY-MM-DD) or ApiTask params persisted as Date from Mongo. */
export const fillHolesReportingDateSchema = z.union([
  dateStringSchema,
  z.date().transform((value) => toSliceDate(value)),
]);

export const postSkuSliceFillHolesSchema = z
  .object({
    dateFrom: fillHolesReportingDateSchema,
    dateTo: fillHolesReportingDateSchema,
    konkName: z
      .string()
      .trim()
      .min(1, "konkName is required")
      .transform((value) => value.toLowerCase())
      .optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.konkName && isInactiveCompetitor(value.konkName)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Competitor is inactive",
        path: ["konkName"],
      });
    }
    const from = toSliceDate(value.dateFrom);
    const to = toSliceDate(value.dateTo);
    if (from.getTime() > to.getTime()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "dateFrom must be on or before dateTo",
        path: ["dateFrom"],
      });
    }
  });

export type PostSkuSliceFillHolesInput = z.infer<typeof postSkuSliceFillHolesSchema>;
