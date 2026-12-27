import { Sku } from "../../skus/models/Sku.js";

export type KonkSkuSliceLean = {
  _id: { toString(): string };
  productId?: string;
  url?: string;
};

/**
 * Все SKU конкурента — каталог ночного group-среза, включая не-sliced.
 */
export async function loadKonkSkusForSlice(
  konkName: string,
  select: string = "_id productId url",
): Promise<KonkSkuSliceLean[]> {
  return (await Sku.find({ konkName }).select(select).lean()) as KonkSkuSliceLean[];
}
