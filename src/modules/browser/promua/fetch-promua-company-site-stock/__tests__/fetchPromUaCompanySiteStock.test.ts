import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchPromUaCompanySiteStock } from "../fetchPromUaCompanySiteStock.js";
import {
  createPromUaImpitClient,
  setPromUaHttpClientFactoryForTests,
} from "../../http/createPromUaImpitClient.js";
import {
  ADD_PRODUCT_TO_CART_QUERY,
  CART_CHANGE_PRODUCT_QUANTITY_QUERY,
  PROMUA_CART_PROBE_QUANTITY,
  PROMUA_CART_REMOVE_QUANTITY,
} from "../../cart/promUaCartGraphqlQueries.js";
import { resetPromUaStockFailureLogForTests } from "../../log-promua-stock-failure/logPromUaStockFailure.js";
import { PromUaRateLimitedError } from "../../promua-rate-limited-error/promUaRateLimitedError.js";

vi.mock("../../http/createPromUaImpitClient.js", async () => {
  const actual = await vi.importActual<typeof import("../../http/createPromUaImpitClient.js")>(
    "../../http/createPromUaImpitClient.js",
  );
  return {
    ...actual,
    createPromUaImpitClient: vi.fn(),
  };
});

const ORIGIN = "https://example.com.ua";
const PRODUCT_URL = "https://example.com.ua/ua/p123-item.html";
const PRODUCT_ID = "123";
const CART_ID = "cart-1";
const NEGATIVE = { stock: -1, price: -1 };

type Ctx = { htmlPrice: number | undefined };

const ADD_SUCCESS = {
  data: {
    cartAddProduct: {
      __typename: "CartAddProductSuccess",
      self: {
        cartList: {
          carts: [
            {
              id: CART_ID,
              items: [
                {
                  productId: PRODUCT_ID,
                  price: { unit: { selling: "2.00" } },
                },
              ],
            },
          ],
        },
      },
    },
  },
};

const CHANGE_RECALCULATED = {
  data: {
    cartChangeProductQuantity: {
      __typename: "RequestedQuantityRecalculatedType",
      recalculatedReason: "EXCEEDS_AMOUNT_OF_PRODUCT_IN_STOCK",
      recalculatedQuantity: 42,
      self: {
        cartList: {
          cart: {
            items: [
              {
                productId: PRODUCT_ID,
                price: { unit: { selling: "2.00" } },
              },
            ],
          },
        },
      },
    },
  },
};

const CHANGE_REMOVED = {
  data: {
    cartChangeProductQuantity: {
      __typename: "RequestedQuantitySet",
    },
  },
};

function baseParams(
  overrides: Partial<Parameters<typeof fetchPromUaCompanySiteStock<Ctx, typeof NEGATIVE>>[0]> = {},
) {
  return {
    origin: ORIGIN,
    productUrl: PRODUCT_URL,
    negativeOutcome: NEGATIVE,
    logLabel: "test",
    parseHtmlContext: (): Ctx => ({ htmlPrice: 1.5 }),
    resolveHtmlPrice: (ctx: Ctx) => ctx.htmlPrice,
    normalizeOutcome: ({
      quantity,
      unitPrice,
    }: {
      quantity: number;
      unitPrice: number | undefined;
      ctx: Ctx;
    }) => (unitPrice === undefined ? NEGATIVE : { stock: quantity, price: unitPrice }),
    ...overrides,
  };
}

describe("fetchPromUaCompanySiteStock", () => {
  const mockGet = vi.fn();
  const mockPost = vi.fn();

  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    resetPromUaStockFailureLogForTests();
    setPromUaHttpClientFactoryForTests(null);
    vi.mocked(createPromUaImpitClient).mockReset();
    vi.mocked(createPromUaImpitClient).mockResolvedValue({
      get: mockGet,
      post: mockPost,
    });
  });

  it("returns negative when productId is missing", async () => {
    const result = await fetchPromUaCompanySiteStock(
      baseParams({ productUrl: "https://example.com.ua/no-id" }),
    );
    expect(result).toEqual(NEGATIVE);
    expect(createPromUaImpitClient).not.toHaveBeenCalled();
  });

  it("reuses the origin session client for stock GET", async () => {
    mockGet.mockResolvedValue({ status: 200, body: "<html>ok</html>", cookieHeader: "" });
    mockPost.mockResolvedValue({
      status: 200,
      body: {
        data: {
          cartAddProduct: {
            __typename: "ProductNotOrderableError",
          },
        },
      },
      cookieHeader: "",
    });
    await fetchPromUaCompanySiteStock(baseParams());
    expect(createPromUaImpitClient).toHaveBeenCalledWith(ORIGIN);
  });

  it("returns negative when HTML GET is 4xx", async () => {
    mockGet.mockResolvedValue({ status: 404, body: "<html>missing</html>", cookieHeader: "" });
    const result = await fetchPromUaCompanySiteStock(baseParams());
    expect(result).toEqual(NEGATIVE);
    expect(mockPost).not.toHaveBeenCalled();
  });

  it("throws PromUaRateLimitedError when HTML GET is 429", async () => {
    mockGet.mockResolvedValue({ status: 429, body: "<html>slow</html>", cookieHeader: "" });
    await expect(fetchPromUaCompanySiteStock(baseParams())).rejects.toBeInstanceOf(
      PromUaRateLimitedError,
    );
    expect(mockPost).not.toHaveBeenCalled();
  });

  it("rethrows PromUaRateLimitedError from the HTTP client", async () => {
    mockGet.mockRejectedValue(new PromUaRateLimitedError("limited"));
    await expect(fetchPromUaCompanySiteStock(baseParams())).rejects.toBeInstanceOf(
      PromUaRateLimitedError,
    );
  });

  it("returns negative when HTML is empty", async () => {
    mockGet.mockResolvedValue({ status: 200, body: "   ", cookieHeader: "" });
    const result = await fetchPromUaCompanySiteStock(baseParams());
    expect(result).toEqual(NEGATIVE);
  });

  it("treats missing HTML body as empty", async () => {
    mockGet.mockResolvedValue({ status: 200, body: undefined, cookieHeader: "" });
    const result = await fetchPromUaCompanySiteStock(baseParams());
    expect(result).toEqual(NEGATIVE);
  });

  it("returns stock 0 with HTML price when not orderable", async () => {
    mockGet.mockResolvedValue({ status: 200, body: "<html>ok</html>", cookieHeader: "" });
    mockPost.mockResolvedValue({
      status: 200,
      body: {
        data: {
          cartAddProduct: {
            __typename: "ProductNotOrderableError",
          },
        },
      },
      cookieHeader: "",
    });

    const result = await fetchPromUaCompanySiteStock(baseParams());
    expect(result).toEqual({ stock: 0, price: 1.5 });
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockPost.mock.calls[0][0]).toContain("AddProductToCart");
  });

  it("continues GraphQL when HTML is OOS but price is missing", async () => {
    mockGet.mockResolvedValue({
      status: 200,
      body: `<html><li data-qaid="presence_data">Немає в наявності</li></html>`,
      cookieHeader: "",
    });
    mockPost.mockResolvedValue({
      status: 200,
      body: {
        data: {
          cartAddProduct: {
            __typename: "ProductNotOrderableError",
          },
        },
      },
      cookieHeader: "",
    });

    const result = await fetchPromUaCompanySiteStock(
      baseParams({
        parseHtmlContext: () => ({ htmlPrice: undefined }),
      }),
    );
    expect(result).toEqual(NEGATIVE);
    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it("returns stock 0 from HTML presence without GraphQL", async () => {
    mockGet.mockResolvedValue({
      status: 200,
      body: `<html><li data-qaid="presence_data">Немає в наявності</li></html>`,
      cookieHeader: "",
    });

    const result = await fetchPromUaCompanySiteStock(baseParams());
    expect(result).toEqual({ stock: 0, price: 1.5 });
    expect(mockPost).not.toHaveBeenCalled();
  });

  it("returns recalculated quantity and resolved price on success", async () => {
    mockGet.mockResolvedValue({ status: 200, body: "<html>ok</html>", cookieHeader: "" });
    mockPost
      .mockResolvedValueOnce({
        status: 200,
        body: ADD_SUCCESS,
        cookieHeader: "",
      })
      .mockResolvedValueOnce({
        status: 200,
        body: CHANGE_RECALCULATED,
        cookieHeader: "",
      })
      .mockResolvedValueOnce({
        status: 200,
        body: CHANGE_REMOVED,
        cookieHeader: "",
      });

    const result = await fetchPromUaCompanySiteStock(baseParams());
    expect(result).toEqual({ stock: 42, price: 1.5 });
    expect(mockPost).toHaveBeenCalledTimes(3);
    expect(mockPost.mock.calls[0][1]).toEqual(
      expect.objectContaining({
        operationName: "AddProductToCart",
        query: ADD_PRODUCT_TO_CART_QUERY,
      }),
    );
    expect(mockPost.mock.calls[1][1]).toEqual(
      expect.objectContaining({
        operationName: "CartChangeProductQuantity",
        query: CART_CHANGE_PRODUCT_QUANTITY_QUERY,
        variables: expect.objectContaining({
          payload: expect.objectContaining({
            quantity: PROMUA_CART_PROBE_QUANTITY,
          }),
        }),
      }),
    );
    expect(mockPost.mock.calls[2][1]).toEqual(
      expect.objectContaining({
        operationName: "CartChangeProductQuantity",
        query: CART_CHANGE_PRODUCT_QUANTITY_QUERY,
        variables: expect.objectContaining({
          payload: expect.objectContaining({
            quantity: PROMUA_CART_REMOVE_QUANTITY,
          }),
        }),
      }),
    );
  });

  it("falls back to GraphQL price when HTML price is missing", async () => {
    mockGet.mockResolvedValue({ status: 200, body: "<html>ok</html>", cookieHeader: "" });
    mockPost
      .mockResolvedValueOnce({
        status: 200,
        body: ADD_SUCCESS,
        cookieHeader: "",
      })
      .mockResolvedValueOnce({
        status: 200,
        body: CHANGE_RECALCULATED,
        cookieHeader: "",
      })
      .mockResolvedValueOnce({
        status: 200,
        body: CHANGE_REMOVED,
        cookieHeader: "",
      });

    const result = await fetchPromUaCompanySiteStock(
      baseParams({
        parseHtmlContext: () => ({ htmlPrice: undefined }),
      }),
    );
    expect(result).toEqual({ stock: 42, price: 2 });
  });

  it("returns negative on add HTTP error", async () => {
    mockGet.mockResolvedValue({ status: 200, body: "<html>ok</html>", cookieHeader: "" });
    mockPost.mockResolvedValue({ status: 500, body: {}, cookieHeader: "" });
    const result = await fetchPromUaCompanySiteStock(baseParams());
    expect(result).toEqual(NEGATIVE);
  });

  it("throws when add GraphQL is 429", async () => {
    mockGet.mockResolvedValue({ status: 200, body: "<html>ok</html>", cookieHeader: "" });
    mockPost.mockResolvedValue({ status: 429, body: {}, cookieHeader: "" });
    await expect(fetchPromUaCompanySiteStock(baseParams())).rejects.toBeInstanceOf(
      PromUaRateLimitedError,
    );
  });

  it("returns negative when add is not success", async () => {
    mockGet.mockResolvedValue({ status: 200, body: "<html>ok</html>", cookieHeader: "" });
    mockPost.mockResolvedValue({
      status: 200,
      body: { data: { cartAddProduct: { __typename: "AuthenticationError" } } },
      cookieHeader: "",
    });
    const result = await fetchPromUaCompanySiteStock(baseParams());
    expect(result).toEqual(NEGATIVE);
  });

  it("returns negative on change HTTP error", async () => {
    mockGet.mockResolvedValue({ status: 200, body: "<html>ok</html>", cookieHeader: "" });
    mockPost
      .mockResolvedValueOnce({ status: 200, body: ADD_SUCCESS, cookieHeader: "" })
      .mockResolvedValueOnce({ status: 500, body: {}, cookieHeader: "" })
      .mockResolvedValueOnce({ status: 200, body: CHANGE_REMOVED, cookieHeader: "" });
    const result = await fetchPromUaCompanySiteStock(baseParams());
    expect(result).toEqual(NEGATIVE);
    expect(mockPost).toHaveBeenCalledTimes(3);
  });

  it("throws when change GraphQL is 429", async () => {
    mockGet.mockResolvedValue({ status: 200, body: "<html>ok</html>", cookieHeader: "" });
    mockPost
      .mockResolvedValueOnce({ status: 200, body: ADD_SUCCESS, cookieHeader: "" })
      .mockResolvedValueOnce({ status: 429, body: {}, cookieHeader: "" });
    await expect(fetchPromUaCompanySiteStock(baseParams())).rejects.toBeInstanceOf(
      PromUaRateLimitedError,
    );
  });

  it("returns negative when change qty is not recalculated", async () => {
    mockGet.mockResolvedValue({ status: 200, body: "<html>ok</html>", cookieHeader: "" });
    mockPost
      .mockResolvedValueOnce({ status: 200, body: ADD_SUCCESS, cookieHeader: "" })
      .mockResolvedValueOnce({
        status: 200,
        body: { data: { cartChangeProductQuantity: { __typename: "RequestedQuantitySet" } } },
        cookieHeader: "",
      })
      .mockResolvedValueOnce({ status: 200, body: CHANGE_REMOVED, cookieHeader: "" });
    const result = await fetchPromUaCompanySiteStock(baseParams());
    expect(result).toEqual(NEGATIVE);
    expect(mockPost).toHaveBeenCalledTimes(3);
  });

  it("returns negative when OOS GraphQL has no HTML price", async () => {
    mockGet.mockResolvedValue({ status: 200, body: "<html>ok</html>", cookieHeader: "" });
    mockPost.mockResolvedValue({
      status: 200,
      body: { data: { cartAddProduct: { __typename: "ProductNotOrderableError" } } },
      cookieHeader: "",
    });
    const result = await fetchPromUaCompanySiteStock(
      baseParams({ parseHtmlContext: () => ({ htmlPrice: undefined }) }),
    );
    expect(result).toEqual(NEGATIVE);
  });

  it("returns negative when in-stock has no HTML or GraphQL price", async () => {
    mockGet.mockResolvedValue({ status: 200, body: "<html>ok</html>", cookieHeader: "" });
    mockPost
      .mockResolvedValueOnce({
        status: 200,
        body: {
          data: {
            cartAddProduct: {
              __typename: "CartAddProductSuccess",
              self: { cartList: { carts: [{ id: CART_ID, items: [] }] } },
            },
          },
        },
        cookieHeader: "",
      })
      .mockResolvedValueOnce({
        status: 200,
        body: {
          data: {
            cartChangeProductQuantity: {
              __typename: "RequestedQuantityRecalculatedType",
              recalculatedReason: "EXCEEDS_AMOUNT_OF_PRODUCT_IN_STOCK",
              recalculatedQuantity: 42,
            },
          },
        },
        cookieHeader: "",
      })
      .mockResolvedValueOnce({ status: 200, body: CHANGE_REMOVED, cookieHeader: "" });
    const result = await fetchPromUaCompanySiteStock(
      baseParams({ parseHtmlContext: () => ({ htmlPrice: undefined }) }),
    );
    expect(result).toEqual(NEGATIVE);
  });

  it("uses add GraphQL price when change payload has no unit selling", async () => {
    mockGet.mockResolvedValue({ status: 200, body: "<html>ok</html>", cookieHeader: "" });
    mockPost
      .mockResolvedValueOnce({ status: 200, body: ADD_SUCCESS, cookieHeader: "" })
      .mockResolvedValueOnce({
        status: 200,
        body: {
          data: {
            cartChangeProductQuantity: {
              __typename: "RequestedQuantityRecalculatedType",
              recalculatedReason: "EXCEEDS_AMOUNT_OF_PRODUCT_IN_STOCK",
              recalculatedQuantity: 42,
            },
          },
        },
        cookieHeader: "",
      })
      .mockResolvedValueOnce({ status: 200, body: CHANGE_REMOVED, cookieHeader: "" });
    const result = await fetchPromUaCompanySiteStock(
      baseParams({ parseHtmlContext: () => ({ htmlPrice: undefined }) }),
    );
    expect(result).toEqual({ stock: 42, price: 2 });
  });

  it("returns negative on network error", async () => {
    mockGet.mockRejectedValue(new Error("network"));
    const result = await fetchPromUaCompanySiteStock(baseParams());
    expect(result).toEqual(NEGATIVE);
  });

  it("returns negative when thrown value is not an Error", async () => {
    mockGet.mockRejectedValue("boom");
    const result = await fetchPromUaCompanySiteStock(baseParams());
    expect(result).toEqual(NEGATIVE);
  });

  it("keeps successful stock when cart cleanup fails", async () => {
    mockGet.mockResolvedValue({ status: 200, body: "<html>ok</html>", cookieHeader: "" });
    mockPost
      .mockResolvedValueOnce({ status: 200, body: ADD_SUCCESS, cookieHeader: "" })
      .mockResolvedValueOnce({ status: 200, body: CHANGE_RECALCULATED, cookieHeader: "" })
      .mockResolvedValueOnce({
        status: 200,
        body: {
          data: {
            cartChangeProductQuantity: { __typename: "RequestedQuantityInvalidQuantityError" },
          },
        },
        cookieHeader: "",
      });

    const result = await fetchPromUaCompanySiteStock(baseParams());
    expect(result).toEqual({ stock: 42, price: 1.5 });
    expect(mockPost).toHaveBeenCalledTimes(3);
  });

  it("throws when cart cleanup GraphQL is 429", async () => {
    mockGet.mockResolvedValue({ status: 200, body: "<html>ok</html>", cookieHeader: "" });
    mockPost
      .mockResolvedValueOnce({ status: 200, body: ADD_SUCCESS, cookieHeader: "" })
      .mockResolvedValueOnce({ status: 200, body: CHANGE_RECALCULATED, cookieHeader: "" })
      .mockResolvedValueOnce({ status: 429, body: {}, cookieHeader: "" });
    await expect(fetchPromUaCompanySiteStock(baseParams())).rejects.toBeInstanceOf(
      PromUaRateLimitedError,
    );
  });
});
