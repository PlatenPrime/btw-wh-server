/**
 * Витринная цена partymall: `2 619.76 грн`, nbsp/thin space тысяч, запятая десятичных.
 * Пустая или нечисловая строка → null.
 */
export function parsePartymallPriceText(raw: string): number | null {
  const normalized = raw.replace(/\s+/g, "").replace(/,/g, ".").trim();
  const match = normalized.match(/(\d+(?:\.\d+)?)/);
  if (!match?.[1]) {
    return null;
  }
  const value = parseFloat(match[1]);
  return Number.isFinite(value) ? value : null;
}
