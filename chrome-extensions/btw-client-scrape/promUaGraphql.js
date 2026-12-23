import { URLSearchParams } from "node:url";

export const PROMUA_CART_PROBE_QUANTITY = 10_000_000_000;
export const PROMUA_CART_REMOVE_QUANTITY = 0;

export const ADD_PRODUCT_TO_CART_QUERY = `
  mutation AddProductToCart($payload: CartAddProductInput!, $viewerSource: ViewerSource!) {
    cartAddProduct(payload: $payload) {
      ... on CartAddProductSuccess {
        __typename
        self {
          cartList {
            carts(viewerSource: $viewerSource) {
              id
              items {
                productId
                price { unit { selling } }
              }
            }
          }
        }
      }
      ... on ProductNotOrderableError { __typename }
      ... on CantAddDeletedProductToCartErrorType { __typename }
      ... on CartItemsLimitReachedError { __typename }
      ... on ProductAlreadyInCartError { __typename }
    }
  }
`;

export const CART_CHANGE_PRODUCT_QUANTITY_QUERY = `
  mutation CartChangeProductQuantity($payload: CartChangeProductQuantityInput!, $source: ViewerSource!, $cartId: ID!) {
    cartChangeProductQuantity(payload: $payload) {
      ... on RequestedQuantitySet { __typename }
      ... on RequestedQuantityRecalculatedType {
        __typename
        recalculatedReason: reason
        recalculatedQuantity
        self {
          cartList {
            cart(id: $cartId, viewerSource: $source) {
              items {
                productId
                price { unit { selling } }
              }
            }
          }
        }
      }
      __typename
    }
  }
`;

export function buildPromUaGraphqlUrl(origin, operationName) {
  const params = new URLSearchParams({
    operation_name: operationName,
    source: "COMPANY_SITE",
  });
  return `${String(origin).replace(/\/$/, "")}/bfg/graphql?${params.toString()}`;
}
