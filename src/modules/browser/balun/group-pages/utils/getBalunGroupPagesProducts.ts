import * as cheerio from "cheerio";
import { resolveHrefAgainstBase } from "../../../utils/resolve-href-against-base/resolveHrefAgainstBase.js";
import {
  crawlHtmlGroupListingPages,
  getNextPageUrlFromLinkRelNext,
  mergeSearchParamsFromSource,
} from "../../../group-pages/utils/crawlHtmlGroupListingPages.js";
import { getGroupPagesThrottleDelayMs } from "../../../group-pages/config/groupPagesThrottle.js";
import { parsePromUaGroupListingProducts } from "../../../group-pages/utils/parsePromUaGroupListingProducts.js";
import { fetchPromUaListingHtml } from "../../../promua/fetch-promua-listing-html/fetchPromUaListingHtml.js";
import {
  getBalunGroupPagesProductsSchema,
  type GetBalunGroupPagesProductsInput,
} from "./getBalunGroupPagesProductsSchema.js";

export type BalunGroupPageProduct = {
  productId: string;
  title: string;
  url: string;
  imageUrl: string;
};

function parseProductsFromPage(
  $: cheerio.CheerioAPI,
  currentPageUrl: string,
): Map<string, BalunGroupPageProduct> {
  return parsePromUaGroupListingProducts($, currentPageUrl);
}

export async function getBalunGroupPagesProducts(
  input: GetBalunGroupPagesProductsInput,
): Promise<BalunGroupPageProduct[]> {
  const parseResult = getBalunGroupPagesProductsSchema.safeParse(input);
  if (!parseResult.success) {
    throw new Error(parseResult.error.message);
  }

  const { groupUrl, maxPages = 100 } = parseResult.data;

  return crawlHtmlGroupListingPages({
    startUrl: groupUrl,
    maxPages,
    parseProductsFromPage,
    getNextPageUrl: ($, url) => {
      const next = getNextPageUrlFromLinkRelNext($, url, resolveHrefAgainstBase);
      if (!next) {
        return null;
      }
      return mergeSearchParamsFromSource(next, groupUrl);
    },
    delayBeforeNextMs: getGroupPagesThrottleDelayMs,
    getHtml: fetchPromUaListingHtml,
  });
}
