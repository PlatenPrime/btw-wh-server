const STOCK_CLAMP_REASON = "EXCEEDS_AMOUNT_OF_PRODUCT_IN_STOCK";

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseNonNegativeNumber(value) {
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0 ? value : null;
  }
  if (typeof value === "string") {
    const n = Number(
      String(value)
        .replace(",", ".")
        .replace(/[^\d.-]/g, ""),
    );
    return Number.isFinite(n) && n >= 0 ? n : null;
  }
  return null;
}

function unwrapData(body) {
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return null;
    }
  }
  return isRecord(body) && isRecord(body.data) ? body.data : null;
}

function readUnitSelling(item) {
  if (!isRecord(item) || !isRecord(item.price) || !isRecord(item.price.unit)) {
    return null;
  }
  return parseNonNegativeNumber(item.price.unit.selling);
}

function pickItem(items, productId) {
  if (!Array.isArray(items)) return undefined;
  const records = items.filter(isRecord);
  return records.find((item) => String(item.productId) === String(productId)) ?? records[0];
}

export function parsePromUaAddProductResponse(body, productId) {
  const data = unwrapData(body);
  if (!data || !isRecord(data.cartAddProduct)) {
    return { kind: "error" };
  }
  const payload = data.cartAddProduct;
  const typename = typeof payload.__typename === "string" ? payload.__typename : "";
  if (typename === "CartAddProductSuccess") {
    const carts =
      isRecord(payload.self) &&
      isRecord(payload.self.cartList) &&
      Array.isArray(payload.self.cartList.carts)
        ? payload.self.cartList.carts.filter(isRecord)
        : [];
    const cart = carts[0];
    const cartId = cart && typeof cart.id === "string" ? cart.id.trim() : "";
    if (!cartId) {
      return { kind: "error" };
    }
    const item = pickItem(cart.items, productId);
    return {
      kind: "success",
      cartId,
      unitSellingPrice: item ? readUnitSelling(item) : null,
    };
  }
  if (
    typename === "ProductNotOrderableError" ||
    typename === "CantAddDeletedProductToCartErrorType"
  ) {
    return { kind: "notOrderable" };
  }
  return { kind: "error" };
}

export function parsePromUaChangeQuantityResponse(body, productId) {
  const data = unwrapData(body);
  if (!data || !isRecord(data.cartChangeProductQuantity)) {
    return { kind: "error" };
  }
  const payload = data.cartChangeProductQuantity;
  const typename = typeof payload.__typename === "string" ? payload.__typename : "";
  if (typename === "RequestedQuantitySet") {
    return { kind: "set" };
  }
  if (typename === "RequestedQuantityRecalculatedType") {
    if (payload.recalculatedReason !== STOCK_CLAMP_REASON) {
      return { kind: "error" };
    }
    const quantity = parseNonNegativeNumber(payload.recalculatedQuantity);
    if (quantity === null) {
      return { kind: "error" };
    }
    const cart =
      isRecord(payload.self) &&
      isRecord(payload.self.cartList) &&
      isRecord(payload.self.cartList.cart)
        ? payload.self.cartList.cart
        : undefined;
    const item = cart ? pickItem(cart.items, productId) : undefined;
    return {
      kind: "recalculated",
      quantity,
      unitSellingPrice: item ? readUnitSelling(item) : null,
    };
  }
  return { kind: "error" };
}
