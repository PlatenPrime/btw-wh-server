import { beforeEach, describe, expect, it, vi } from "vitest";
import { getBalunStockData } from "../getBalunStockData.js";
import { createPromUaImpitClient } from "../../../promua/http/createPromUaImpitClient.js";
import {
  ADD_PRODUCT_TO_CART_QUERY,
  CART_CHANGE_PRODUCT_QUANTITY_QUERY,
  PROMUA_CART_PROBE_QUANTITY,
  PROMUA_CART_REMOVE_QUANTITY,
} from "../../../promua/cart/promUaCartGraphqlQueries.js";

vi.mock("../../../promua/promuaIdleMode.js", () => ({ PROMUA_IDLE_MODE: false }));

vi.mock("../../../promua/http/createPromUaImpitClient.js", async () => {
  const actual = await vi.importActual<
    typeof import("../../../promua/http/createPromUaImpitClient.js")
  >("../../../promua/http/createPromUaImpitClient.js");
  return {
    ...actual,
    createPromUaImpitClient: vi.fn(),
  };
});

vi.mock("../../../utils/browserRequest.js", () => ({
  logBrowserError: vi.fn(),
}));

const PRODUCT_URL = "https://balun.com.ua/ua/p1341824038-folgirovannaya-sharik-zvezda.html";
const PRODUCT_ID = "1341824038";
const CART_ID = "1094691970";
const HTML_WITH_PRICE = `
  <div data-analytics='{"clerk":{"price_original":"1.46"}}'></div>
`;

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
                  price: { unit: { selling: "1.46" } },
                },
              ],
            },
          ],
        },
      },
    },
  },
};

const CHANGE_REMOVED = {
  data: {
    cartChangeProductQuantity: { __typename: "RequestedQuantitySet" },
  },
};

const CHANGE_RECALCULATED = {
  data: {
    cartChangeProductQuantity: {
      __typename: "RequestedQuantityRecalculatedType",
      recalculatedReason: "EXCEEDS_AMOUNT_OF_PRODUCT_IN_STOCK",
      recalculatedQuantity: 371,
      self: {
        cartList: {
          cart: {
            items: [
              {
                productId: PRODUCT_ID,
                price: { unit: { selling: "1.46" } },
              },
            ],
          },
        },
      },
    },
  },
};

function htmlOk(body: string, cookieHeader = "") {
  return { status: 200, body, cookieHeader };
}

function postOk(body: unknown, cookieHeader = "") {
  return { status: 200, body, cookieHeader };
}

describe("getBalunStockData", () => {
  const mockGet = vi.fn();
  const mockPost = vi.fn();

  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    vi.mocked(createPromUaImpitClient).mockReset();
    vi.mocked(createPromUaImpitClient).mockResolvedValue({
      get: mockGet,
      post: mockPost,
    });
  });

  describe("Валидация входных данных", () => {
    it("должен выбрасывать ошибку при пустой ссылке", async () => {
      await expect(getBalunStockData("")).rejects.toThrow("Link is required and must be a string");
    });

    it("должен выбрасывать ошибку при пробельной ссылке", async () => {
      await expect(getBalunStockData("   ")).rejects.toThrow(
        "Link is required and must be a string",
      );
    });

    it("должен выбрасывать ошибку при null", async () => {
      await expect(getBalunStockData(null as unknown as string)).rejects.toThrow(
        "Link is required and must be a string",
      );
    });

    it("должен выбрасывать ошибку при undefined", async () => {
      await expect(getBalunStockData(undefined as unknown as string)).rejects.toThrow(
        "Link is required and must be a string",
      );
    });

    it("должен выбрасывать ошибку при не-строковом link", async () => {
      await expect(getBalunStockData(123 as unknown as string)).rejects.toThrow(
        "Link is required and must be a string",
      );
    });
  });

  it("returns stock from recalculatedQuantity and HTML price", async () => {
    mockGet.mockResolvedValueOnce(htmlOk(HTML_WITH_PRICE, "csrf_token_company_site=cookie-csrf"));
    mockPost
      .mockResolvedValueOnce(postOk(ADD_SUCCESS))
      .mockResolvedValueOnce(postOk(CHANGE_RECALCULATED))
      .mockResolvedValueOnce(postOk(CHANGE_REMOVED));

    const result = await getBalunStockData(PRODUCT_URL);

    expect(result).toEqual({ stock: 371, price: 1.46 });
    expect(mockPost).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining("operation_name=AddProductToCart"),
      expect.objectContaining({
        operationName: "AddProductToCart",
        query: ADD_PRODUCT_TO_CART_QUERY,
        variables: {
          payload: {
            productId: PRODUCT_ID,
            quantity: 1,
            source: "COMPANY_SITE",
          },
          viewerSource: "COMPANY_SITE",
        },
      }),
      expect.objectContaining({
        Cookie: expect.stringContaining("csrf_token_company_site=cookie-csrf"),
        "x-csrftoken": "cookie-csrf",
      }),
    );
    expect(mockPost).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("operation_name=CartChangeProductQuantity"),
      expect.objectContaining({
        operationName: "CartChangeProductQuantity",
        query: CART_CHANGE_PRODUCT_QUANTITY_QUERY,
        variables: {
          payload: {
            productId: PRODUCT_ID,
            quantity: PROMUA_CART_PROBE_QUANTITY,
            source: "COMPANY_SITE",
          },
          cartId: CART_ID,
          source: "COMPANY_SITE",
        },
      }),
      expect.anything(),
    );
    expect(mockPost).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining("operation_name=CartChangeProductQuantity"),
      expect.objectContaining({
        operationName: "CartChangeProductQuantity",
        variables: expect.objectContaining({
          payload: expect.objectContaining({
            productId: PRODUCT_ID,
            quantity: PROMUA_CART_REMOVE_QUANTITY,
          }),
        }),
      }),
      expect.anything(),
    );
  });

  it("prefers HTML csrf token over cookie", async () => {
    mockGet.mockResolvedValueOnce(
      htmlOk(
        `${HTML_WITH_PRICE}<meta name="csrf-token" content="html-csrf">`,
        "csrf_token_company_site=cookie-csrf",
      ),
    );
    mockPost
      .mockResolvedValueOnce(postOk(ADD_SUCCESS))
      .mockResolvedValueOnce(postOk(CHANGE_RECALCULATED))
      .mockResolvedValueOnce(postOk(CHANGE_REMOVED));

    await getBalunStockData(PRODUCT_URL);

    expect(mockPost.mock.calls[0]?.[2]).toEqual(
      expect.objectContaining({ "x-csrftoken": "html-csrf" }),
    );
  });

  it("falls back to GraphQL unit selling when HTML price is missing", async () => {
    mockGet.mockResolvedValueOnce(htmlOk("<html>product</html>"));
    mockPost
      .mockResolvedValueOnce(postOk(ADD_SUCCESS))
      .mockResolvedValueOnce(postOk(CHANGE_RECALCULATED))
      .mockResolvedValueOnce(postOk(CHANGE_REMOVED));

    await expect(getBalunStockData(PRODUCT_URL)).resolves.toEqual({
      stock: 371,
      price: 1.46,
    });
  });

  it("returns -1 when productId is missing in URL", async () => {
    await expect(getBalunStockData("https://balun.com.ua/ua/catalog")).resolves.toEqual({
      stock: -1,
      price: -1,
    });
    expect(createPromUaImpitClient).not.toHaveBeenCalled();
  });

  it("returns -1 when product page HTML is empty", async () => {
    mockGet.mockResolvedValueOnce(htmlOk("  "));
    await expect(getBalunStockData(PRODUCT_URL)).resolves.toEqual({
      stock: -1,
      price: -1,
    });
    expect(mockPost).not.toHaveBeenCalled();
  });

  it("returns stock 0 when add says not orderable and HTML price exists", async () => {
    mockGet.mockResolvedValueOnce(htmlOk(HTML_WITH_PRICE));
    mockPost.mockResolvedValueOnce(
      postOk({
        data: {
          cartAddProduct: { __typename: "ProductNotOrderableError" },
        },
      }),
    );

    await expect(getBalunStockData(PRODUCT_URL)).resolves.toEqual({
      stock: 0,
      price: 1.46,
    });
    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it("returns stock 0 from product_price when analytics is missing", async () => {
    mockGet.mockResolvedValueOnce(
      htmlOk(
        `<span data-qaid="product_price" data-qaprice="6.58">6,58 ₴</span><li data-qaid="presence_data">Немає в наявності</li>`,
      ),
    );

    await expect(getBalunStockData(PRODUCT_URL)).resolves.toEqual({
      stock: 0,
      price: 6.58,
    });
    expect(mockPost).not.toHaveBeenCalled();
  });

  it("returns artikul from product_code on OOS HTML", async () => {
    mockGet.mockResolvedValueOnce(
      htmlOk(
        `<span data-qaid="product_code" title="01729">01729</span><span data-qaid="product_price" data-qaprice="6.58">6,58 ₴</span><li data-qaid="presence_data">Немає в наявності</li>`,
      ),
    );

    await expect(getBalunStockData(PRODUCT_URL)).resolves.toEqual({
      stock: 0,
      price: 6.58,
      artikul: "01729",
    });
    expect(mockPost).not.toHaveBeenCalled();
  });

  it("returns -1 when add says not orderable without a price", async () => {
    mockGet.mockResolvedValueOnce(htmlOk("<html>product</html>"));
    mockPost.mockResolvedValueOnce(
      postOk({
        data: {
          cartAddProduct: { __typename: "ProductNotOrderableError" },
        },
      }),
    );

    await expect(getBalunStockData(PRODUCT_URL)).resolves.toEqual({
      stock: -1,
      price: -1,
    });
  });

  it("returns -1 on AuthenticationError", async () => {
    mockGet.mockResolvedValueOnce(htmlOk(HTML_WITH_PRICE));
    mockPost.mockResolvedValueOnce(
      postOk({
        data: { cartAddProduct: { __typename: "AuthenticationError" } },
      }),
    );

    await expect(getBalunStockData(PRODUCT_URL)).resolves.toEqual({
      stock: -1,
      price: -1,
    });
  });

  it("returns -1 when change qty is accepted without clamp", async () => {
    mockGet.mockResolvedValueOnce(htmlOk(HTML_WITH_PRICE));
    mockPost
      .mockResolvedValueOnce(postOk(ADD_SUCCESS))
      .mockResolvedValueOnce(
        postOk({
          data: {
            cartChangeProductQuantity: { __typename: "RequestedQuantitySet" },
          },
        }),
      )
      .mockResolvedValueOnce(postOk(CHANGE_REMOVED));

    await expect(getBalunStockData(PRODUCT_URL)).resolves.toEqual({
      stock: -1,
      price: -1,
    });
  });

  it("returns -1 when add HTTP status is 4xx", async () => {
    mockGet.mockResolvedValueOnce(htmlOk(HTML_WITH_PRICE));
    mockPost.mockResolvedValueOnce({ status: 403, body: {}, cookieHeader: "" });

    await expect(getBalunStockData(PRODUCT_URL)).resolves.toEqual({
      stock: -1,
      price: -1,
    });
  });

  it("returns -1 when change HTTP status is 4xx", async () => {
    mockGet.mockResolvedValueOnce(htmlOk(HTML_WITH_PRICE));
    mockPost
      .mockResolvedValueOnce(postOk(ADD_SUCCESS))
      .mockResolvedValueOnce({ status: 500, body: {}, cookieHeader: "" })
      .mockResolvedValueOnce(postOk(CHANGE_REMOVED));

    await expect(getBalunStockData(PRODUCT_URL)).resolves.toEqual({
      stock: -1,
      price: -1,
    });
  });

  it("returns -1 when recalculated but no price from HTML or GraphQL", async () => {
    mockGet.mockResolvedValueOnce(htmlOk("<html>product</html>"));
    mockPost
      .mockResolvedValueOnce(
        postOk({
          data: {
            cartAddProduct: {
              __typename: "CartAddProductSuccess",
              self: { cartList: { carts: [{ id: CART_ID, items: [] }] } },
            },
          },
        }),
      )
      .mockResolvedValueOnce(
        postOk({
          data: {
            cartChangeProductQuantity: {
              __typename: "RequestedQuantityRecalculatedType",
              recalculatedReason: "EXCEEDS_AMOUNT_OF_PRODUCT_IN_STOCK",
              recalculatedQuantity: 371,
            },
          },
        }),
      )
      .mockResolvedValueOnce(postOk(CHANGE_REMOVED));

    await expect(getBalunStockData(PRODUCT_URL)).resolves.toEqual({
      stock: -1,
      price: -1,
    });
  });

  it("returns -1 on network error", async () => {
    mockGet.mockRejectedValueOnce(new Error("Network error"));
    await expect(getBalunStockData(PRODUCT_URL)).resolves.toEqual({
      stock: -1,
      price: -1,
    });
  });

  it("omits x-csrftoken when HTML and cookie have no token", async () => {
    mockGet.mockResolvedValueOnce(htmlOk(HTML_WITH_PRICE, "cid=1"));
    mockPost
      .mockResolvedValueOnce(postOk(ADD_SUCCESS))
      .mockResolvedValueOnce(postOk(CHANGE_RECALCULATED))
      .mockResolvedValueOnce(postOk(CHANGE_REMOVED));

    await getBalunStockData(PRODUCT_URL);

    const headers = mockPost.mock.calls[0]?.[2] as Record<string, string>;
    expect(headers["x-csrftoken"]).toBeUndefined();
  });
});
