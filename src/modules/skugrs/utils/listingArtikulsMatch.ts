function normalizeListingArtikul(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

/**
 * Один и тот же товар: оба артикула непустые и равны после схлопывания пробелов.
 * Пустая сторона совпадением не считается.
 */
export function listingArtikulsMatch(
  stored: string | null | undefined,
  incoming: string | null | undefined,
): boolean {
  const left = normalizeListingArtikul(stored);
  const right = normalizeListingArtikul(incoming);
  return left.length > 0 && left === right;
}
