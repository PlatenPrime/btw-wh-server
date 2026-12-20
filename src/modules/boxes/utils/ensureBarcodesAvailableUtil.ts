import { Box } from "../models/Box.js";

export const ensureBarcodesAvailableUtil = async (
  barcodes: string[],
  excludeId?: string,
): Promise<boolean> => {
  const filter: Record<string, unknown> = { barcodes: { $in: barcodes } };
  if (excludeId) {
    filter._id = { $ne: excludeId };
  }

  const existing = await Box.findOne(filter).select("_id").lean();
  return !existing;
};
