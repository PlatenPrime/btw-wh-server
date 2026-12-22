import { logBrowserError } from "../../utils/browserRequest.js";
import {
  ADD_PRODUCT_TO_CART_QUERY,
  CART_CHANGE_PRODUCT_QUANTITY_QUERY,
  PROMUA_CART_PROBE_QUANTITY,
} from "../cart/promUaCartGraphqlQueries.js";
import {
  parsePromUaAddProductResponse,
  parsePromUaChangeQuantityResponse,
} from "../cart/parsePromUaCartGraphql.js";
import { postPromUaGraphql } from "../cart/postPromUaGraphql.js";
import { removePromUaCartItem } from "../cart/removePromUaCartItem.js";
import { extractPromUaCsrfToken } from "../extract-promua-csrf-token/extractPromUaCsrfToken.js";
import { extractPromUaProductId } from "../extract-promua-product-id/extractPromUaProductId.js";
import {
  createPromUaImpitClient,
  resetPromUaImpitClientCache,
  type PromUaHttpClient,
} from "../http/createPromUaImpitClient.js";
import { isPromUaHtmlOutOfStock } from "../is-promua-html-out-of-stock/isPromUaHtmlOutOfStock.js";
import { logPromUaStockFailure } from "../log-promua-stock-failure/logPromUaStockFailure.js";
import { isPromUaRateLimitedError } from "../promua-rate-limited-error/promUaRateLimitedError.js";
import { throwIfPromUaHttpRateLimited } from "../promua-request-gate/promUaRequestGate.js";
import { readPromUaGraphqlTypename } from "../read-promua-graphql-typename/readPromUaGraphqlTypename.js";
import { resolvePromUaUnitPrice } from "../resolve-promua-unit-price/resolvePromUaUnitPrice.js";

export type FetchPromUaCompanySiteStockParams<TContext, TOutcome> = {
  origin: string;
  productUrl: string;
  negativeOutcome: TOutcome;
  /** Контекст со страницы (цена HTML, packSize, title и т.п.). */
  parseHtmlContext: (html: string) => TContext;
  resolveHtmlPrice: (ctx: TContext) => number | null | undefined;
  /**
   * `quantity` — packs/units из GraphQL (0 при notOrderable).
   * `unitPrice` — уже через resolvePromUaUnitPrice (HTML vs GraphQL).
   */
  normalizeOutcome: (params: {
    quantity: number;
    unitPrice: number | undefined;
    ctx: TContext;
  }) => TOutcome;
  logLabel: string;
};

type FailCtx = {
  logLabel: string;
  productUrl: string;
  htmlLength?: number;
  htmlPrice?: number | null;
};

function failNegative<TOutcome>(
  negativeOutcome: TOutcome,
  ctx: FailCtx,
  reason: string,
  extra: { httpStatus?: number; graphqlTypename?: string; details?: string } = {},
): TOutcome {
  logPromUaStockFailure({ ...ctx, reason, ...extra });
  return negativeOutcome;
}

async function cleanupPromUaCartItem(input: {
  client: PromUaHttpClient;
  origin: string;
  productUrl: string;
  productId: string;
  cartId: string;
  cookieHeader: string;
  csrfToken?: string;
  failCtx: FailCtx;
}): Promise<void> {
  const removed = await removePromUaCartItem(input);
  if (removed.ok) {
    return;
  }
  resetPromUaImpitClientCache(input.origin);
  logPromUaStockFailure({
    ...input.failCtx,
    reason: removed.reason,
    httpStatus: removed.httpStatus,
    graphqlTypename: removed.graphqlTypename,
  });
}

async function probePromUaCartQuantity(input: {
  client: PromUaHttpClient;
  origin: string;
  productUrl: string;
  productId: string;
  cookieHeader: string;
  csrfToken?: string;
  failCtx: FailCtx;
}): Promise<
  | { ok: true; quantity: number; graphqlPrice: number | null }
  | { ok: false; reason: string; httpStatus?: number; graphqlTypename?: string }
> {
  const addResp = await postPromUaGraphql(input.client, {
    origin: input.origin,
    operationName: "AddProductToCart",
    query: ADD_PRODUCT_TO_CART_QUERY,
    variables: {
      payload: {
        productId: input.productId,
        quantity: 1,
        source: "COMPANY_SITE",
      },
      viewerSource: "COMPANY_SITE",
    },
    productUrl: input.productUrl,
    cookieHeader: input.cookieHeader,
    csrfToken: input.csrfToken,
  });

  throwIfPromUaHttpRateLimited(addResp.status, input.productUrl);
  if (addResp.status >= 400) {
    return { ok: false, reason: "add_http_error", httpStatus: addResp.status };
  }

  const addResult = parsePromUaAddProductResponse(addResp.body, input.productId);
  if (addResult.kind === "notOrderable") {
    return { ok: true, quantity: 0, graphqlPrice: null };
  }
  if (addResult.kind !== "success") {
    return {
      ok: false,
      reason: "add_not_success",
      graphqlTypename: readPromUaGraphqlTypename(addResp.body),
    };
  }

  const changeResp = await postPromUaGraphql(input.client, {
    origin: input.origin,
    operationName: "CartChangeProductQuantity",
    query: CART_CHANGE_PRODUCT_QUANTITY_QUERY,
    variables: {
      payload: {
        productId: input.productId,
        quantity: PROMUA_CART_PROBE_QUANTITY,
        source: "COMPANY_SITE",
      },
      cartId: addResult.cartId,
      source: "COMPANY_SITE",
    },
    productUrl: input.productUrl,
    cookieHeader: addResp.cookieHeader,
    csrfToken: input.csrfToken,
  });

  throwIfPromUaHttpRateLimited(changeResp.status, input.productUrl);
  if (changeResp.status >= 400) {
    await cleanupPromUaCartItem({
      ...input,
      cartId: addResult.cartId,
      cookieHeader: addResp.cookieHeader,
    });
    return { ok: false, reason: "change_http_error", httpStatus: changeResp.status };
  }

  await cleanupPromUaCartItem({
    ...input,
    cartId: addResult.cartId,
    cookieHeader: changeResp.cookieHeader,
  });

  const changeResult = parsePromUaChangeQuantityResponse(changeResp.body, input.productId);
  if (changeResult.kind !== "recalculated") {
    return {
      ok: false,
      reason: "change_not_recalculated",
      graphqlTypename: readPromUaGraphqlTypename(changeResp.body),
    };
  }

  return {
    ok: true,
    quantity: changeResult.quantity,
    graphqlPrice: changeResult.unitSellingPrice ?? addResult.unitSellingPrice,
  };
}

/**
 * Общий stock/price pipeline для Prom.ua company site:
 * Impit GET HTML → CSRF → AddProductToCart → CartChangeProductQuantity probe → cleanup qty 0 → normalize.
 * OOS HTML с ценой корзину не трогает.
 */
export async function fetchPromUaCompanySiteStock<TContext, TOutcome>(
  params: FetchPromUaCompanySiteStockParams<TContext, TOutcome>,
): Promise<TOutcome> {
  const {
    origin,
    productUrl,
    negativeOutcome,
    parseHtmlContext,
    resolveHtmlPrice,
    normalizeOutcome,
    logLabel,
  } = params;

  try {
    const productId = extractPromUaProductId(productUrl);
    if (!productId) {
      return failNegative(negativeOutcome, { logLabel, productUrl }, "missing_product_id");
    }

    const client = await createPromUaImpitClient(origin);
    const htmlResponse = await client.get(productUrl);
    const html = String(htmlResponse.body ?? "");
    throwIfPromUaHttpRateLimited(htmlResponse.status, productUrl);
    if (htmlResponse.status >= 400) {
      return failNegative(
        negativeOutcome,
        { logLabel, productUrl, htmlLength: html.length },
        "html_http_error",
        { httpStatus: htmlResponse.status },
      );
    }
    if (!html.trim()) {
      return failNegative(
        negativeOutcome,
        { logLabel, productUrl, htmlLength: html.length },
        "empty_html",
        { httpStatus: htmlResponse.status },
      );
    }

    const ctx = parseHtmlContext(html);
    const htmlPrice = resolveHtmlPrice(ctx);
    const failCtx: FailCtx = {
      logLabel,
      productUrl,
      htmlLength: html.length,
      htmlPrice,
    };
    const csrfToken = extractPromUaCsrfToken(html, htmlResponse.cookieHeader);

    if (isPromUaHtmlOutOfStock(html)) {
      const oosPrice = resolvePromUaUnitPrice(htmlPrice, null);
      if (oosPrice !== undefined) {
        return normalizeOutcome({ quantity: 0, unitPrice: oosPrice, ctx });
      }
    }

    const probe = await probePromUaCartQuantity({
      client,
      origin,
      productUrl,
      productId,
      cookieHeader: htmlResponse.cookieHeader,
      csrfToken,
      failCtx,
    });

    if (!probe.ok) {
      return failNegative(negativeOutcome, failCtx, probe.reason, {
        httpStatus: probe.httpStatus,
        graphqlTypename: probe.graphqlTypename,
      });
    }

    const unitPrice = resolvePromUaUnitPrice(htmlPrice, probe.graphqlPrice);
    if (unitPrice === undefined) {
      return failNegative(
        negativeOutcome,
        failCtx,
        probe.quantity === 0 ? "oos_missing_html_price" : "missing_price",
      );
    }

    return normalizeOutcome({
      quantity: probe.quantity,
      unitPrice,
      ctx,
    });
  } catch (error) {
    if (isPromUaRateLimitedError(error)) {
      resetPromUaImpitClientCache(origin);
      logBrowserError(`Prom.ua rate limited fetching ${logLabel} product page:`, error);
      throw error;
    }
    logBrowserError(`Error fetching data from ${logLabel} product page:`, error);
    return failNegative(negativeOutcome, { logLabel, productUrl }, "exception", {
      details: error instanceof Error ? error.message : String(error),
    });
  }
}
