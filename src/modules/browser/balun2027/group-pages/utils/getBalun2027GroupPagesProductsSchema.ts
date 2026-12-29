import { z } from "zod";

export const getBalun2027GroupPagesProductsSchema = z.object({
  groupUrl: z.string().min(1, "groupUrl is required").url("Invalid URL"),

  maxPages: z.number().int().min(1).max(200).optional(),
});

export type GetBalun2027GroupPagesProductsInput = z.infer<
  typeof getBalun2027GroupPagesProductsSchema
>;
