import { getPartymallGroupSliceCards } from "../partymall/skugr-pages/utils/getPartymallGroupSliceCards.js";
import type { FetchGroupSliceCardsInput, GroupSliceCard } from "./types.js";

export class UnsupportedKonkForGroupSliceError extends Error {
  readonly code = "UNSUPPORTED_KONK";

  constructor(public readonly konkName: string) {
    super(`Group slice listing fetch is not implemented for konkName: ${konkName}`);
    this.name = "UnsupportedKonkForGroupSliceError";
  }
}

/**
 * По имени конкурента обходит листинг группы и возвращает карточки со stock/price.
 */
export async function fetchGroupSliceCardsByKonkName(
  konkName: string,
  input: FetchGroupSliceCardsInput,
): Promise<GroupSliceCard[]> {
  const normalized = konkName.trim().toLowerCase();

  switch (normalized) {
    case "partymall": {
      const rows = await getPartymallGroupSliceCards({
        groupUrl: input.groupUrl,
        ...(input.maxPages !== undefined && { maxPages: input.maxPages }),
      });
      return rows.map((row) => ({
        productId: row.productId,
        title: row.title,
        url: row.url,
        imageUrl: row.imageUrl,
        stock: row.stock,
        price: row.price,
      }));
    }
    default:
      throw new UnsupportedKonkForGroupSliceError(konkName);
  }
}
