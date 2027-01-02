import { z } from "zod";

function emptyToUndefined(val: unknown): unknown {
  if (val === "" || val === undefined || val === null) return undefined;
  return val;
}

export const skuExcelSortOrderSchema = z.preprocess(
  emptyToUndefined,
  z.enum(["asc", "desc"]).optional(),
);

export function skuExcelSortBySchema<T extends readonly [string, ...string[]]>(values: T) {
  return z.preprocess(emptyToUndefined, z.enum(values).optional());
}

export type SkuExcelSortOrder = z.infer<typeof skuExcelSortOrderSchema>;
