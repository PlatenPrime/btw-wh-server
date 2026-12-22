import { describe, expect, it, vi } from "vitest";
import type { PromUaHttpClient } from "../../http/createPromUaImpitClient.js";
import { PromUaRateLimitedError } from "../../promua-rate-limited-error/promUaRateLimitedError.js";
import {
  CART_CHANGE_PRODUCT_QUANTITY_QUERY,
  PROMUA_CART_REMOVE_QUANTITY,
} from "../promUaCartGraphqlQueries.js";
import { removePromUaCartItem } from "../removePromUaCartItem.js";

const INPUT = {
  origin: "https://balun.com.ua",
  productUrl: "https://balun.com.ua/ua/p1-item.html",
  productId: "1",
  cartId: "cart-1",
  cookieHeader: "cid=1",
  csrfToken: "csrf",
};

function clientWithPost(post: PromUaHttpClient["post"]): PromUaHttpClient {
  return { get: vi.fn(), post };
}

describe("removePromUaCartItem", () => {
  it("posts quantity 0 and accepts RequestedQuantitySet", async () => {
    const post = vi.fn().mockResolvedValue({
      status: 200,
      body: { data: { cartChangeProductQuantity: { __typename: "RequestedQuantitySet" } } },
      cookieHeader: "cid=2",
    });

    await expect(removePromUaCartItem({ client: clientWithPost(post), ...INPUT })).resolves.toEqual(
      {
        ok: true,
        cookieHeader: "cid=2",
      },
    );
    expect(post.mock.calls[0]?.[1]).toEqual(
      expect.objectContaining({
        operationName: "CartChangeProductQuantity",
        query: CART_CHANGE_PRODUCT_QUANTITY_QUERY,
        variables: expect.objectContaining({
          payload: expect.objectContaining({ quantity: PROMUA_CART_REMOVE_QUANTITY }),
          cartId: "cart-1",
        }),
      }),
    );
  });

  it("accepts warehouse clamp to zero as removed", async () => {
    const post = vi.fn().mockResolvedValue({
      status: 200,
      body: {
        data: {
          cartChangeProductQuantity: {
            __typename: "RequestedQuantityRecalculatedType",
            recalculatedReason: "EXCEEDS_AMOUNT_OF_PRODUCT_IN_STOCK",
            recalculatedQuantity: 0,
          },
        },
      },
      cookieHeader: "",
    });

    await expect(removePromUaCartItem({ client: clientWithPost(post), ...INPUT })).resolves.toEqual(
      {
        ok: true,
        cookieHeader: "cid=1",
      },
    );
  });

  it("returns http error without throwing", async () => {
    const post = vi.fn().mockResolvedValue({ status: 500, body: {}, cookieHeader: "cid=1" });
    await expect(removePromUaCartItem({ client: clientWithPost(post), ...INPUT })).resolves.toEqual(
      {
        ok: false,
        cookieHeader: "cid=1",
        reason: "remove_http_error",
        httpStatus: 500,
      },
    );
  });

  it("returns typename when qty 0 is rejected", async () => {
    const post = vi.fn().mockResolvedValue({
      status: 200,
      body: {
        data: {
          cartChangeProductQuantity: { __typename: "RequestedQuantityInvalidQuantityError" },
        },
      },
      cookieHeader: "cid=1",
    });
    await expect(removePromUaCartItem({ client: clientWithPost(post), ...INPUT })).resolves.toEqual(
      {
        ok: false,
        cookieHeader: "cid=1",
        reason: "remove_not_set",
        graphqlTypename: "RequestedQuantityInvalidQuantityError",
      },
    );
  });

  it("throws on HTTP 429", async () => {
    const post = vi.fn().mockResolvedValue({ status: 429, body: {}, cookieHeader: "" });
    await expect(
      removePromUaCartItem({ client: clientWithPost(post), ...INPUT }),
    ).rejects.toBeInstanceOf(PromUaRateLimitedError);
  });
});
