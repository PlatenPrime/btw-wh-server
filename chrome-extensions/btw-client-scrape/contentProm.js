import { isClientRateLimitedDocument } from "./detectClientRateLimit.js";
import {
  extractPromUaCsrfToken,
  extractPromUaProductId,
  hasPromUaListingMarkup,
  isPromUaHtmlOutOfStock,
} from "./parsePromUaPage.js";
import {
  parsePromUaAddProductResponse,
  parsePromUaChangeQuantityResponse,
} from "./parsePromUaCart.js";
import {
  ADD_PRODUCT_TO_CART_QUERY,
  CART_CHANGE_PRODUCT_QUANTITY_QUERY,
  PROMUA_CART_PROBE_QUANTITY,
  PROMUA_CART_REMOVE_QUANTITY,
  buildPromUaGraphqlUrl,
} from "./promUaGraphql.js";

async function postGraphql(operationName, query, variables, csrfToken) {
  const origin = location.origin;
  const headers = {
    Accept: "application/json, text/plain, */*",
    "Content-Type": "application/json",
    "X-Language": "uk",
    "X-Requested-With": "XMLHttpRequest",
  };
  if (csrfToken) {
    headers["x-csrftoken"] = csrfToken;
  }
  const res = await fetch(buildPromUaGraphqlUrl(origin, operationName), {
    method: "POST",
    credentials: "include",
    headers,
    body: JSON.stringify({ operationName, variables, query }),
  });
  const text = await res.text();
  let body = text;
  try {
    body = JSON.parse(text);
  } catch {
    /* keep text */
  }
  return { status: res.status, body };
}

async function cleanupCart(productId, cartId, csrfToken) {
  await postGraphql(
    "CartChangeProductQuantity",
    CART_CHANGE_PRODUCT_QUANTITY_QUERY,
    {
      payload: {
        productId,
        quantity: PROMUA_CART_REMOVE_QUANTITY,
        source: "COMPANY_SITE",
      },
      cartId,
      source: "COMPANY_SITE",
    },
    csrfToken,
  );
}

async function probeCart(productId, csrfToken) {
  const addResp = await postGraphql(
    "AddProductToCart",
    ADD_PRODUCT_TO_CART_QUERY,
    {
      payload: { productId, quantity: 1, source: "COMPANY_SITE" },
      viewerSource: "COMPANY_SITE",
    },
    csrfToken,
  );
  if (addResp.status === 429) {
    return { rateLimited: true };
  }
  if (addResp.status >= 400) {
    return { error: `add_http_${addResp.status}` };
  }
  const addResult = parsePromUaAddProductResponse(addResp.body, productId);
  if (addResult.kind === "notOrderable") {
    return { cart: { quantity: 0, graphqlPrice: null } };
  }
  if (addResult.kind !== "success") {
    return { error: "add_not_success" };
  }

  const changeResp = await postGraphql(
    "CartChangeProductQuantity",
    CART_CHANGE_PRODUCT_QUANTITY_QUERY,
    {
      payload: {
        productId,
        quantity: PROMUA_CART_PROBE_QUANTITY,
        source: "COMPANY_SITE",
      },
      cartId: addResult.cartId,
      source: "COMPANY_SITE",
    },
    csrfToken,
  );
  if (changeResp.status === 429) {
    await cleanupCart(productId, addResult.cartId, csrfToken);
    return { rateLimited: true };
  }
  await cleanupCart(productId, addResult.cartId, csrfToken);
  if (changeResp.status >= 400) {
    return { error: `change_http_${changeResp.status}` };
  }
  const changeResult = parsePromUaChangeQuantityResponse(changeResp.body, productId);
  if (changeResult.kind !== "recalculated") {
    return { error: "change_not_recalculated" };
  }
  return {
    cart: {
      quantity: changeResult.quantity,
      graphqlPrice: changeResult.unitSellingPrice ?? addResult.unitSellingPrice,
    },
  };
}

async function scrapePromProduct() {
  const html = document.documentElement.outerHTML;
  const sourceUrl = location.href;
  const productId = extractPromUaProductId(sourceUrl);
  if (!productId) {
    return { error: "missing_product_id", html, sourceUrl };
  }
  if (isPromUaHtmlOutOfStock(document)) {
    return { html, sourceUrl, oos: true };
  }
  const csrfToken = extractPromUaCsrfToken(html, document.cookie);
  const probe = await probeCart(productId, csrfToken);
  if (probe.rateLimited) {
    return { html, sourceUrl, rateLimited: true };
  }
  if (probe.error) {
    return { html, sourceUrl, error: probe.error };
  }
  return { html, sourceUrl, cart: probe.cart };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (isClientRateLimitedDocument(document)) {
    sendResponse({ rateLimited: true, html: document.documentElement.outerHTML });
    return false;
  }
  if (message && message.type === "GET_LISTING_HTML") {
    sendResponse({
      html: document.documentElement.outerHTML,
      pageUrl: location.href,
      hasListingMarkup: hasPromUaListingMarkup(document),
    });
    return false;
  }
  if (message && message.type === "SCRAPE_PROM_PRODUCT") {
    scrapePromProduct()
      .then(sendResponse)
      .catch((err) => {
        sendResponse({
          error: err instanceof Error ? err.message : String(err),
          html: document.documentElement.outerHTML,
          sourceUrl: location.href,
        });
      });
    return true;
  }
  return false;
});
