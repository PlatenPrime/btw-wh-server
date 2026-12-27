import type { GroupSliceCard } from "../../browser/group-slices/types.js";
import type { ISkugr } from "../../skugrs/models/Skugr.js";
import { fillSkugrSkusFromProductsUtil } from "../../skugrs/utils/fillSkugrSkusFromProductsUtil.js";
import { groupSliceCardsToFillProducts } from "./groupSliceCardsToFillProducts.js";

/**
 * Fill группы по уже скачанному листингу среза: без второго HTTP.
 */
export async function fillSkugrFromGroupSliceCards(
  skugr: ISkugr,
  cards: readonly GroupSliceCard[],
): Promise<void> {
  await fillSkugrSkusFromProductsUtil(skugr, groupSliceCardsToFillProducts(cards));
}
