import type { PromUaHttpClient } from "../http/createPromUaImpitClient.js";
import { throwIfPromUaHttpRateLimited } from "../promua-request-gate/promUaRequestGate.js";
import { readPromUaGraphqlTypename } from "../read-promua-graphql-typename/readPromUaGraphqlTypename.js";
import { parsePromUaChangeQuantityResponse } from "./parsePromUaCartGraphql.js";
import { postPromUaGraphql } from "./postPromUaGraphql.js";
import {
  CART_CHANGE_PRODUCT_QUANTITY_QUERY,
  PROMUA_CART_REMOVE_QUANTITY,
} from "./promUaCartGraphqlQueries.js";

export type RemovePromUaCartItemResult =
  | { ok: true; cookieHeader: string }
  | {
      ok: false;
      cookieHeader: string;
      reason: string;
      httpStatus?: number;
      graphqlTypename?: string;
    };

/**
 * Снимает позицию с общей Impit-сессии: company-site JS не даёт отдельный cartRemove,
 * поэтому qty 0 уходит в тот же CartChangeProductQuantity.
 */
export async function removePromUaCartItem(input: {
  client: PromUaHttpClient;
  origin: string;
  productUrl: string;
  productId: string;
  cartId: string;
  cookieHeader: string;
  csrfToken?: string;
}): Promise<RemovePromUaCartItemResult> {
  const changeResp = await postPromUaGraphql(input.client, {
    origin: input.origin,
    operationName: "CartChangeProductQuantity",
    query: CART_CHANGE_PRODUCT_QUANTITY_QUERY,
    variables: {
      payload: {
        productId: input.productId,
        quantity: PROMUA_CART_REMOVE_QUANTITY,
        source: "COMPANY_SITE",
      },
      cartId: input.cartId,
      source: "COMPANY_SITE",
    },
    productUrl: input.productUrl,
    cookieHeader: input.cookieHeader,
    csrfToken: input.csrfToken,
  });

  throwIfPromUaHttpRateLimited(changeResp.status, input.productUrl);
  if (changeResp.status >= 400) {
    return {
      ok: false,
      cookieHeader: changeResp.cookieHeader,
      reason: "remove_http_error",
      httpStatus: changeResp.status,
    };
  }

  const changeResult = parsePromUaChangeQuantityResponse(changeResp.body, input.productId);
  const removed =
    changeResult.kind === "set" ||
    (changeResult.kind === "recalculated" && changeResult.quantity === 0);
  if (!removed) {
    return {
      ok: false,
      cookieHeader: changeResp.cookieHeader,
      reason: "remove_not_set",
      graphqlTypename: readPromUaGraphqlTypename(changeResp.body),
    };
  }

  return { ok: true, cookieHeader: changeResp.cookieHeader };
}
