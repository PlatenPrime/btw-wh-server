import { getAirGroupPagesProducts } from "../air/group-pages/utils/getAirGroupPagesProducts.js";
import { getPerfectGroupPagesProducts } from "../perfect/group-pages/utils/getPerfectGroupPagesProducts.js";
import { getSharteGroupPagesProducts } from "../sharte/group-pages/utils/getSharteGroupPagesProducts.js";
import { getSvbumGroupPagesProducts } from "../svbum/group-pages/utils/getSvbumGroupPagesProducts.js";
import { getYumiGroupPagesProducts } from "../yumi/group-pages/utils/getYumiGroupPagesProducts.js";
import { getYuminGroupPagesProducts } from "../yumin/group-pages/utils/getYuminGroupPagesProducts.js";
import { getPartymallGroupPagesProducts } from "../partymall/skugr-pages/utils/getPartymallGroupPagesProducts.js";
import { getBalun2027GroupPagesProducts } from "../balun2027/group-pages/utils/getBalun2027GroupPagesProducts.js";
import type { FetchGroupProductsInput, GroupBrowserProduct } from "./types.js";

type GroupPageProductRow = Pick<GroupBrowserProduct, keyof GroupBrowserProduct>;

function buildGroupPagesFetchArgs(input: FetchGroupProductsInput): FetchGroupProductsInput {
  return {
    groupUrl: input.groupUrl,
    ...(input.maxPages !== undefined && { maxPages: input.maxPages }),
  };
}

async function fetchGroupPagesProductsVia(
  input: FetchGroupProductsInput,
  fetcher: (args: FetchGroupProductsInput) => Promise<ReadonlyArray<GroupPageProductRow>>,
): Promise<GroupBrowserProduct[]> {
  const rows = await fetcher(buildGroupPagesFetchArgs(input));
  return rows.map((p) => {
    const artikul = p.artikul?.replace(/\s+/g, " ").trim();
    return {
      title: p.title,
      url: p.url,
      imageUrl: p.imageUrl,
      productId: p.productId,
      ...(artikul ? { artikul } : {}),
    };
  });
}

export class UnsupportedKonkForGroupProductsError extends Error {
  constructor(public readonly konkName: string) {
    super(`Group products fetch is not implemented for konkName: ${konkName}`);
    this.name = "UnsupportedKonkForGroupProductsError";
  }
}

/**
 * По имени конкурента вызывает соответствующую утилиту обхода страниц группы.
 */
export async function fetchGroupProductsByKonkName(
  konkName: string,
  input: FetchGroupProductsInput,
): Promise<GroupBrowserProduct[]> {
  const normalized = konkName.trim().toLowerCase();

  switch (normalized) {
    case "yumi":
      return fetchGroupPagesProductsVia(input, getYumiGroupPagesProducts);
    case "yumin":
      return fetchGroupPagesProductsVia(input, getYuminGroupPagesProducts);
    case "air":
      return fetchGroupPagesProductsVia(input, getAirGroupPagesProducts);
    case "sharte":
      return fetchGroupPagesProductsVia(input, getSharteGroupPagesProducts);
    case "perfect":
      return fetchGroupPagesProductsVia(input, getPerfectGroupPagesProducts);
    case "svbum":
      return fetchGroupPagesProductsVia(input, getSvbumGroupPagesProducts);
    case "partymall":
      return fetchGroupPagesProductsVia(input, getPartymallGroupPagesProducts);
    case "balun2027":
      return fetchGroupPagesProductsVia(input, getBalun2027GroupPagesProducts);
    default:
      throw new UnsupportedKonkForGroupProductsError(konkName);
  }
}
