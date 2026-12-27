import { Sku } from "../../../models/Sku.js";
import { getInactiveCompetitorNames } from "../../../../slices/config/inactiveCompetitors.js";
import { throwIfInactiveCompetitor } from "../../../../slices/utils/inactiveCompetitorError.js";

const ALL_KONKS = "all" as const;

export async function deleteKonkInvalidSkusUtil(
  konkName: string,
): Promise<{ deletedCount: number }> {
  if (konkName !== ALL_KONKS) {
    throwIfInactiveCompetitor(konkName);
  }

  const inactive = getInactiveCompetitorNames();
  const filter =
    konkName === ALL_KONKS
      ? {
          isInvalid: true as const,
          konkName: { $not: new RegExp(`^(${inactive.join("|")})$`, "i") },
        }
      : { konkName, isInvalid: true as const };

  const res = await Sku.deleteMany(filter);
  return { deletedCount: res.deletedCount };
}
