/**
 * Карточка листинга группы для среза: identity для fill + сырые витринные stock/price.
 * `productId` — id на сайте конкурента, до склейки с konkName.
 */
export type GroupSliceCard = {
  productId: string;
  title: string;
  url: string;
  imageUrl: string;
  stock: number;
  price: number;
  /** Артикул с листинга, если конкурент его отдаёт. */
  artikul?: string;
};

export type FetchGroupSliceCardsInput = {
  groupUrl: string;
  maxPages?: number;
};
