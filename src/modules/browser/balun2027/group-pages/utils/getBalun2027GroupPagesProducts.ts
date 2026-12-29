import type { CheerioAPI } from "cheerio";
import { getGroupPagesThrottleDelayMs } from "../../../group-pages/config/groupPagesThrottle.js";
import { crawlHtmlGroupListingPages } from "../../../group-pages/utils/crawlHtmlGroupListingPages.js";
import { fetchPageHtml } from "../../../utils/fetchPageHtml.js";
import {
  getBalun2027GroupPagesProductsSchema,
  type GetBalun2027GroupPagesProductsInput,
} from "./getBalun2027GroupPagesProductsSchema.js";
import {
  parseBalun2027GroupListingProducts,
  type Balun2027GroupPageProduct,
} from "./parseBalun2027GroupListingProducts.js";
import { getBalun2027NextPageUrl } from "./get-balun2027-next-page-url/getBalun2027NextPageUrl.js";

export type { Balun2027GroupPageProduct };
export { getBalun2027NextPageUrl } from "./get-balun2027-next-page-url/getBalun2027NextPageUrl.js";

function parseProductsFromPage(
  $: CheerioAPI,
  currentPageUrl: string,
): Map<string, Balun2027GroupPageProduct> {
  return parseBalun2027GroupListingProducts($, currentPageUrl);
}

export async function getBalun2027GroupPagesProducts(
  input: GetBalun2027GroupPagesProductsInput,
): Promise<Balun2027GroupPageProduct[]> {
  const parseResult = getBalun2027GroupPagesProductsSchema.safeParse(input);
  if (!parseResult.success) {
    throw new Error(parseResult.error.message);
  }

  const { groupUrl, maxPages = 200 } = parseResult.data;

  return crawlHtmlGroupListingPages({
    startUrl: groupUrl,
    maxPages,
    parseProductsFromPage,
    getNextPageUrl: getBalun2027NextPageUrl,
    stopOnEmptyPage: true,
    delayBeforeNextMs: () => getGroupPagesThrottleDelayMs("balun2027"),
    getHtml: (url) => fetchPageHtml(url, { konkName: "balun2027" }),
  });
}
