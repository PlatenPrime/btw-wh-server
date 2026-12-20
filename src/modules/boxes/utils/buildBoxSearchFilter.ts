import { escapeRegex } from "./escapeRegex.js";

export const buildBoxSearchFilter = (search?: string): Record<string, unknown> => {
  const normalized = search?.trim() ?? "";
  if (!normalized) {
    return {};
  }

  const pattern = escapeRegex(normalized);
  return {
    $or: [
      { artikul: { $regex: pattern, $options: "i" } },
      { barcodes: { $regex: pattern, $options: "i" } },
    ],
  };
};
