import type { BrowserCheerio } from "../../../utils/cheerioTypes.js";
import { parseSvbumAttrNumber } from "./parseSvbumAttrNumber.js";

/** Витринная цена из `.price-new`: `data-special`, иначе `data-price`. */
export function parseSvbumPriceNew($scope: BrowserCheerio): number | null {
  const $priceNew = $scope.find(".price-new").first();
  if ($priceNew.length === 0) {
    return null;
  }
  const special = parseSvbumAttrNumber(
    $priceNew.find("[data-special]").first().attr("data-special"),
  );
  if (special !== null) {
    return special;
  }
  return parseSvbumAttrNumber($priceNew.find("[data-price]").first().attr("data-price"));
}
