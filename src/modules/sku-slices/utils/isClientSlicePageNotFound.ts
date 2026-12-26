const NOT_FOUND_RE = /помилка\s*404|ошибка\s*404/i;
const AIR_CARD_RE =
  /id=["']max-product-quantity["']|us-price-actual|us-price-new|us-product-info-code/i;
const PROM_CARD_RE =
  /data-qaid=["']product_price["']|data-qaid=["']product_name["']|<li[^>]*data-qaid=["']presence_data["']/i;

export function isHttpNotFoundStatus(status: unknown): boolean {
  return status === 404 || status === 410;
}

function isAirClientSliceHtml(html: string): boolean {
  return AIR_CARD_RE.test(html);
}

function isPromClientSliceHtml(html: string): boolean {
  return PROM_CARD_RE.test(html);
}

/**
 * 404/410 витрины: HTTP статус или полная HTML-страница ошибки без узлов карточки.
 * Slim-фрагмент 404 без статуса сюда не попадает — его закрывает `httpStatus`.
 */
export function isClientSlicePageNotFound(input: {
  konkName: string;
  html: string;
  httpStatus?: number;
}): boolean {
  if (isHttpNotFoundStatus(input.httpStatus)) {
    return true;
  }

  const html = String(input.html || "");
  if (!html || !NOT_FOUND_RE.test(html)) {
    return false;
  }

  if (input.konkName === "air") {
    return !isAirClientSliceHtml(html);
  }

  return !isPromClientSliceHtml(html);
}
