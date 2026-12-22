const RATE_LIMIT_RE =
  /too many requests|http\s*429|error\s*429|забагато запитів|слишком много запросов/i;

export function isClientRateLimitedDocument(doc) {
  const title = String((doc && doc.title) || "");
  const headingEl = doc && typeof doc.querySelector === "function" ? doc.querySelector("h1") : null;
  const heading = headingEl ? String(headingEl.textContent || "") : "";
  return RATE_LIMIT_RE.test(title) || RATE_LIMIT_RE.test(heading);
}

export function isHttpRateLimited(status) {
  return Number(status) === 429;
}
