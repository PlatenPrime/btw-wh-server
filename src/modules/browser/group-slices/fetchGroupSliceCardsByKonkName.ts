import { getPartymallGroupSliceCards } from "../partymall/skugr-pages/utils/getPartymallGroupSliceCards.js";
import { getSvbumGroupSliceCards } from "../svbum/group-pages/utils/getSvbumGroupSliceCards.js";
import type { FetchGroupSliceCardsInput, GroupSliceCard } from "./types.js";

export class UnsupportedKonkForGroupSliceError extends Error {
  readonly code = "UNSUPPORTED_KONK";

  constructor(public readonly konkName: string) {
    super(`Group slice listing fetch is not implemented for konkName: ${konkName}`);
    this.name = "UnsupportedKonkForGroupSliceError";
  }
}

function mapSliceCards(
  rows: ReadonlyArray<{
    productId: string;
    title: string;
    url: string;
    imageUrl: string;
    stock: number;
    price: number;
  }>,
): GroupSliceCard[] {
  return rows.map((row) => ({
    productId: row.productId,
    title: row.title,
    url: row.url,
    imageUrl: row.imageUrl,
    stock: row.stock,
    price: row.price,
  }));
}

/**
 * По имени конкурента обходит листинг группы и возвращает карточки со stock/price.
 */
export async function fetchGroupSliceCardsByKonkName(
  konkName: string,
  input: FetchGroupSliceCardsInput,
): Promise<GroupSliceCard[]> {
  const normalized = konkName.trim().toLowerCase();
  const fetchInput = {
    groupUrl: input.groupUrl,
    ...(input.maxPages !== undefined && { maxPages: input.maxPages }),
  };

  switch (normalized) {
    case "partymall":
      return mapSliceCards(await getPartymallGroupSliceCards(fetchInput));
    case "svbum":
      return mapSliceCards(await getSvbumGroupSliceCards(fetchInput));
    default:
      throw new UnsupportedKonkForGroupSliceError(konkName);
  }
}
