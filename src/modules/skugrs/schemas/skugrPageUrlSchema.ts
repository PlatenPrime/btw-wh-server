import { z } from "zod";

/** Пустая строка или абсолютный URL. */
export const skugrPageUrlSchema = z.union([
  z.literal(""),
  z.string().url("PageUrl must be a valid URL"),
]);
