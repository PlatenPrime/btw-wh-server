import { toMoney } from "../../../utils/to-money/toMoney.js";
import { extractSvbumPackCount } from "../svbum-pack-count/extractSvbumPackCount.js";
import { SVBUM_STOCK_PRICE_NEGATIVE, type SvbumStockPrice } from "./resolveSvbumPackStockPrice.js";

/**
 * Простая карточка без radio-фасовок: qty и витринная цена.
 * `N шт` в title делит цену и умножает остаток.
 */
export function resolveSvbumSimpleStockPrice(input: {
  qty: number | null;
  unitPrice: number | null;
  title: string;
}): SvbumStockPrice {
  if (input.qty === null || !Number.isInteger(input.qty) || input.qty < 0) {
    return { ...SVBUM_STOCK_PRICE_NEGATIVE };
  }
  if (input.unitPrice === null || !Number.isFinite(input.unitPrice)) {
    return { ...SVBUM_STOCK_PRICE_NEGATIVE };
  }

  const packCount = extractSvbumPackCount(input.title);
  if (packCount !== null && packCount > 0) {
    return {
      stock: input.qty * packCount,
      price: toMoney(input.unitPrice / packCount),
    };
  }

  return { stock: input.qty, price: toMoney(input.unitPrice) };
}
