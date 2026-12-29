import { normalizeCompetitorName } from "./excludedCompetitors.js";

export type SliceKind = "sku" | "group";

/**
 * Вид ночного/компенсирующего среза: sku — страница товара, group — листинг групп.
 * Нет записи — sku. Новый group-konk: строка здесь + listing-парсер stock/price.
 * Group сейчас: `balun2027`, `partymall`, `svbum`.
 */
export const SLICE_KIND_BY_KONK: Readonly<Record<string, SliceKind>> = {
  balun2027: "group",
  partymall: "group",
  svbum: "group",
};

export function resolveSliceKind(konkName: string): SliceKind {
  const key = normalizeCompetitorName(konkName);
  return SLICE_KIND_BY_KONK[key] ?? "sku";
}

export function isGroupSliceKonk(konkName: string): boolean {
  return resolveSliceKind(konkName) === "group";
}
