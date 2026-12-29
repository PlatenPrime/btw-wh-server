import { toMoney } from "../../../utils/to-money/toMoney.js";

export type SvbumStockPrice = {
  stock: number;
  price: number;
};

export type SvbumPackOffer = {
  packSize: number;
  qty: number;
  packPrice: number;
};

export const SVBUM_STOCK_PRICE_NEGATIVE: SvbumStockPrice = { stock: -1, price: -1 };

function isValidPackOffer(offer: SvbumPackOffer): boolean {
  return (
    Number.isInteger(offer.qty) &&
    offer.qty >= 0 &&
    Number.isInteger(offer.packSize) &&
    offer.packSize > 0 &&
    Number.isFinite(offer.packPrice)
  );
}

/**
 * Фасовки → штучный остаток и цена за штуку самой мелкой фасовки.
 * Остаток — сумма `qty × packSize` по всем валидным вариантам, включая OOS.
 */
export function resolveSvbumPackStockPrice(offers: readonly SvbumPackOffer[]): SvbumStockPrice {
  const valid = offers.filter(isValidPackOffer);
  if (valid.length === 0) {
    return { ...SVBUM_STOCK_PRICE_NEGATIVE };
  }

  let smallest = valid[0]!;
  for (let i = 1; i < valid.length; i++) {
    const offer = valid[i]!;
    if (offer.packSize < smallest.packSize) {
      smallest = offer;
    }
  }

  const stock = valid.reduce((sum, offer) => sum + offer.qty * offer.packSize, 0);
  return {
    stock,
    price: toMoney(smallest.packPrice / smallest.packSize),
  };
}
