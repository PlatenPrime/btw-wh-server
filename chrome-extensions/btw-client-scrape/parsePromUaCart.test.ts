import { describe, expect, it } from "vitest";
import {
  parsePromUaAddProductResponse,
  parsePromUaChangeQuantityResponse,
} from "./parsePromUaCart.js";

describe("parsePromUaCart", () => {
  it("reads add success cart id and price", () => {
    expect(
      parsePromUaAddProductResponse(
        {
          data: {
            cartAddProduct: {
              __typename: "CartAddProductSuccess",
              self: {
                cartList: {
                  carts: [
                    {
                      id: "c1",
                      items: [{ productId: "9", price: { unit: { selling: 1.5 } } }],
                    },
                  ],
                },
              },
            },
          },
        },
        "9",
      ),
    ).toEqual({ kind: "success", cartId: "c1", unitSellingPrice: 1.5 });
  });

  it("returns error for malformed add payload", () => {
    expect(parsePromUaAddProductResponse({}, "9")).toEqual({ kind: "error" });
    expect(parsePromUaAddProductResponse("not-json", "9")).toEqual({ kind: "error" });
  });

  it("maps not orderable", () => {
    expect(
      parsePromUaAddProductResponse(
        { data: { cartAddProduct: { __typename: "ProductNotOrderableError" } } },
        "9",
      ),
    ).toEqual({ kind: "notOrderable" });
  });

  it("parses JSON string body and missing selling price", () => {
    expect(
      parsePromUaAddProductResponse(
        JSON.stringify({
          data: {
            cartAddProduct: {
              __typename: "CartAddProductSuccess",
              self: { cartList: { carts: [{ id: "c1", items: [{ productId: "9" }] }] } },
            },
          },
        }),
        "9",
      ),
    ).toEqual({ kind: "success", cartId: "c1", unitSellingPrice: null });
  });

  it("returns error for RequestedQuantitySet without clamp", () => {
    expect(
      parsePromUaChangeQuantityResponse(
        { data: { cartChangeProductQuantity: { __typename: "RequestedQuantitySet" } } },
        "9",
      ),
    ).toEqual({ kind: "set" });
  });

  it("reads recalculated quantity", () => {
    expect(
      parsePromUaChangeQuantityResponse(
        {
          data: {
            cartChangeProductQuantity: {
              __typename: "RequestedQuantityRecalculatedType",
              recalculatedReason: "EXCEEDS_AMOUNT_OF_PRODUCT_IN_STOCK",
              recalculatedQuantity: 12,
              self: {
                cartList: {
                  cart: {
                    items: [{ productId: "9", price: { unit: { selling: 2 } } }],
                  },
                },
              },
            },
          },
        },
        "9",
      ),
    ).toEqual({ kind: "recalculated", quantity: 12, unitSellingPrice: 2 });
  });
});
