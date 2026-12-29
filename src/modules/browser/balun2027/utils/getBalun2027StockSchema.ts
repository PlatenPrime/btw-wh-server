import { z } from "zod";

export const getBalun2027StockSchema = z.object({
  link: z.string().min(1, "Link is required").url("Invalid URL"),
});

export type GetBalun2027StockInput = z.infer<typeof getBalun2027StockSchema>;
