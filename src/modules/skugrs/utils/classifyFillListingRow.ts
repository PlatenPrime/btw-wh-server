import type { GroupBrowserProduct } from "../../browser/group-products/types.js";
import { listingArtikulsMatch } from "./listingArtikulsMatch.js";

export type FillListingRowKind = "link-url-owner" | "retarget" | "conflict" | "insert";

type FillIdentityRef = {
  id: string;
  url: string;
  artikul?: string;
};

/**
 * Как поступить с карточкой листинга относительно уже известных Sku.
 * `retarget` — тот же товар (productId + artikul), URL записать в существующий документ.
 */
export function classifyFillListingRow(input: {
  row: Pick<GroupBrowserProduct, "url" | "artikul">;
  urlOwner?: FillIdentityRef;
  pidOwner?: FillIdentityRef;
}): FillListingRowKind {
  const canRetarget =
    input.pidOwner !== undefined &&
    input.pidOwner.url !== input.row.url &&
    listingArtikulsMatch(input.pidOwner.artikul, input.row.artikul);

  if (input.urlOwner) {
    const urlHeldByOther = canRetarget && input.urlOwner.id !== input.pidOwner?.id;
    if (urlHeldByOther) return "conflict";
    return "link-url-owner";
  }

  if (canRetarget) return "retarget";
  if (input.pidOwner) return "conflict";
  return "insert";
}
