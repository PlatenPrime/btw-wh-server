import type { CheerioAPI } from "cheerio";
import { getGroupSlicePageDelayMs } from "../../../../slices/utils/competitorScrapeThrottle.js";
import {
  crawlHtmlGroupListingPages,
  mergeSearchParamsFromSource,
} from "../../../group-pages/utils/crawlHtmlGroupListingPages.js";
import { fetchPageHtml } from "../../../utils/fetchPageHtml.js";
import {
  getSvbumGroupPagesProductsSchema,
  type GetSvbumGroupPagesProductsInput,
} from "./getSvbumGroupPagesProductsSchema.js";
import {
  parseSvbumGroupListingSliceCards,
  type SvbumGroupSliceCard,
} from "./parseSvbumGroupListingSliceCards.js";
import { getSvbumNextPageUrl } from "./get-svbum-next-page-url/getSvbumNextPageUrl.js";

function parseProductsFromPage(
  $: CheerioAPI,
  currentPageUrl: string,
): Map<string, SvbumGroupSliceCard> {
  return parseSvbumGroupListingSliceCards($, currentPageUrl);
}

/**
 * Обход листинга группы svbum для среза: те же пагинация/`ocf`, что у fill,
 * но со штучными stock/price и throttle groupSlicePage.
 */
export async function getSvbumGroupSliceCards(
  input: GetSvbumGroupPagesProductsInput,
): Promise<SvbumGroupSliceCard[]> {
  const parseResult = getSvbumGroupPagesProductsSchema.safeParse(input);
  if (!parseResult.success) {
    throw new Error(parseResult.error.message);
  }

  const { groupUrl, maxPages = 100 } = parseResult.data;

  return crawlHtmlGroupListingPages({
    startUrl: groupUrl,
    maxPages,
    parseProductsFromPage,
    getNextPageUrl: ($, url) => {
      const next = getSvbumNextPageUrl($, url);
      if (!next) {
        return null;
      }
      return mergeSearchParamsFromSource(next, groupUrl);
    },
    stopOnEmptyPage: true,
    delayBeforeNextMs: () => getGroupSlicePageDelayMs("svbum"),
    getHtml: (url) => fetchPageHtml(url, { konkName: "svbum" }),
  });
}
