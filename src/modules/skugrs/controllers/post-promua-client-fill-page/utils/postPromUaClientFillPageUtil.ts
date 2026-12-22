import * as cheerio from "cheerio";
import { parsePromUaGroupListingProducts } from "../../../../browser/group-pages/utils/parsePromUaGroupListingProducts.js";
import {
  getNextPageUrlFromLinkRelNext,
  mergeSearchParamsFromSource,
} from "../../../../browser/group-pages/utils/crawlHtmlGroupListingPages.js";
import { resolveHrefAgainstBase } from "../../../../browser/utils/resolve-href-against-base/resolveHrefAgainstBase.js";
import { normalizeCompetitorName } from "../../../../slices/config/excludedCompetitors.js";
import { isPromUaCompanySiteKonk } from "../../../../slices/config/promUaCompanySiteKonks.js";
import { Skugr } from "../../../models/Skugr.js";
import { fillSkugrSkusFromProductsUtil } from "../../../utils/fillSkugrSkusFromProductsUtil.js";
import { sourceUrlMatchesSkugrUrl } from "../../../utils/isAirListingPageOfGroup.js";
import { isPromUaListingPageOfGroup } from "../../../utils/isPromUaListingPageOfGroup.js";
import type { PostPromUaClientFillPageInput } from "../schemas/postPromUaClientFillPageSchema.js";
import type { FillSkugrSkusFromBrowserStats } from "../../../utils/fillSkugrSkusFromProductsUtil.js";

export type PostPromUaClientFillPageResult =
  | {
      ok: true;
      stats: FillSkugrSkusFromBrowserStats;
      nextPageUrl: string | null;
      productsOnPage: number;
    }
  | {
      ok: false;
      code:
        | "SKUGR_NOT_FOUND"
        | "NOT_PROMUA"
        | "KONK_MISMATCH"
        | "URL_MISMATCH"
        | "PAGE_URL_MISMATCH"
        | "PARSE_FAILED";
      message: string;
    };

function hasPromUaListingMarkup($: cheerio.CheerioAPI): boolean {
  return (
    $('li[data-qaid="product-block"]').length > 0 ||
    $('button[data-qaid="buy-button"][data-product-id]').length > 0
  );
}

function resolveNextPageUrl(
  $: cheerio.CheerioAPI,
  productsLength: number,
  pageUrl: string,
  groupUrl: string,
): string | null {
  if (productsLength === 0) {
    return null;
  }
  const next = getNextPageUrlFromLinkRelNext($, pageUrl, resolveHrefAgainstBase);
  if (!next) {
    return null;
  }
  const merged = mergeSearchParamsFromSource(next, groupUrl);
  if (!isPromUaListingPageOfGroup(merged, groupUrl)) {
    return null;
  }
  return merged;
}

/**
 * HTML одной страницы Prom-листинга: сервер парсит карточки и аддитивно заполняет группу.
 */
export async function postPromUaClientFillPageUtil(
  input: PostPromUaClientFillPageInput,
): Promise<PostPromUaClientFillPageResult> {
  const requestedKonk = normalizeCompetitorName(input.konkName);
  if (!isPromUaCompanySiteKonk(requestedKonk)) {
    return {
      ok: false,
      code: "NOT_PROMUA",
      message: "Skugr competitor is not a Prom company site",
    };
  }

  const skugr = await Skugr.findById(input.id).exec();
  if (!skugr) {
    return {
      ok: false,
      code: "SKUGR_NOT_FOUND",
      message: "Skugr not found",
    };
  }

  if (normalizeCompetitorName(skugr.konkName) !== requestedKonk) {
    return {
      ok: false,
      code: "KONK_MISMATCH",
      message: "Skugr competitor does not match client fill konk",
    };
  }

  if (!sourceUrlMatchesSkugrUrl(input.sourceUrl, skugr.url)) {
    return {
      ok: false,
      code: "URL_MISMATCH",
      message: "sourceUrl does not match Skugr.url",
    };
  }

  if (!isPromUaListingPageOfGroup(input.pageUrl, skugr.url)) {
    return {
      ok: false,
      code: "PAGE_URL_MISMATCH",
      message: "pageUrl is not a listing page of this group",
    };
  }

  const $ = cheerio.load(input.html);
  const products = [...parsePromUaGroupListingProducts($, input.pageUrl).values()];
  if (products.length === 0 && !hasPromUaListingMarkup($)) {
    return {
      ok: false,
      code: "PARSE_FAILED",
      message: "Payload did not contain a Prom listing",
    };
  }

  const fillResult = await fillSkugrSkusFromProductsUtil(skugr, products);
  if (!fillResult) {
    return {
      ok: false,
      code: "SKUGR_NOT_FOUND",
      message: "Skugr not found",
    };
  }

  return {
    ok: true,
    stats: fillResult.stats,
    nextPageUrl: resolveNextPageUrl($, products.length, input.pageUrl, skugr.url),
    productsOnPage: products.length,
  };
}
