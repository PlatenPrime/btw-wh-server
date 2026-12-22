import { describe, expect, it } from "vitest";
import { readPromUaGraphqlTypename } from "../readPromUaGraphqlTypename.js";

describe("readPromUaGraphqlTypename", () => {
  it("reads add and change typenames", () => {
    expect(
      readPromUaGraphqlTypename({
        data: { cartAddProduct: { __typename: "ProductNotOrderableError" } },
      }),
    ).toBe("ProductNotOrderableError");
    expect(
      readPromUaGraphqlTypename({
        data: { cartChangeProductQuantity: { __typename: "RequestedQuantitySet" } },
      }),
    ).toBe("RequestedQuantitySet");
  });

  it("returns undefined for malformed bodies", () => {
    expect(readPromUaGraphqlTypename(null)).toBeUndefined();
    expect(readPromUaGraphqlTypename("x")).toBeUndefined();
    expect(readPromUaGraphqlTypename({ data: null })).toBeUndefined();
    expect(readPromUaGraphqlTypename({ data: { cartAddProduct: "x" } })).toBeUndefined();
    expect(readPromUaGraphqlTypename({ data: { cartAddProduct: {} } })).toBeUndefined();
    expect(readPromUaGraphqlTypename({})).toBeUndefined();
    expect(
      readPromUaGraphqlTypename({
        data: { cartChangeProductQuantity: { __typename: 1 } },
      }),
    ).toBeUndefined();
  });
});
