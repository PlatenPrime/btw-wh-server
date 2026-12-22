const OUT_OF_STOCK_RE = /немає в наявності|нет в наличии/i;
const PRODUCT_ID_RE = /\/p(\d+)/i;
const CSRF_PATTERNS = [
  /<meta[^>]+name=["']csrf-token["'][^>]+content=["']([^"']+)["']/i,
  /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']csrf-token["']/i,
  /["']?csrfToken["']?\s*[:=]\s*["']([^"']+)["']/,
  /["']?csrf_token["']?\s*[:=]\s*["']([^"']+)["']/,
];

export function extractPromUaProductId(url) {
  const match = String(url || "").match(PRODUCT_ID_RE);
  return match ? match[1] : undefined;
}

export function isPromUaHtmlOutOfStock(doc) {
  const presence = doc.querySelector('[data-qaid="presence_data"]');
  const text = presence ? String(presence.textContent || "").trim() : "";
  if (!text) {
    return false;
  }
  return OUT_OF_STOCK_RE.test(text);
}

export function extractPromUaCsrfToken(html, cookieHeader) {
  const source = String(html || "");
  for (const pattern of CSRF_PATTERNS) {
    const match = source.match(pattern);
    if (match && match[1]) {
      return match[1];
    }
  }
  const cookie = String(cookieHeader || "");
  const parts = cookie.split(";");
  for (const part of parts) {
    const pair = part.trim();
    const eq = pair.indexOf("=");
    if (eq <= 0) continue;
    if (pair.slice(0, eq).trim() !== "csrf_token_company_site") continue;
    const value = pair.slice(eq + 1).trim();
    if (value) return value;
  }
  return undefined;
}

export function hasPromUaListingMarkup(doc) {
  return Boolean(
    doc.querySelector('li[data-qaid="product-block"]') ||
    doc.querySelector('button[data-qaid="buy-button"][data-product-id]'),
  );
}
