import type { BrowserCheerio } from "../../../utils/cheerioTypes.js";
import { parseSvbumAttrNumber } from "./parseSvbumAttrNumber.js";

/** Цена radio-опции: `data-special`, иначе `data-price`. */
export function parseSvbumOfferPrice($el: BrowserCheerio): number | null {
  const special = parseSvbumAttrNumber($el.attr("data-special"));
  if (special !== null) {
    return special;
  }
  return parseSvbumAttrNumber($el.attr("data-price"));
}
