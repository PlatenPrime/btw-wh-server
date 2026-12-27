import type { Types } from "mongoose";

type SkugrDocLike = {
  _id: Types.ObjectId | { toString: () => string };
  konkName: string;
  prodName: string;
  title: string;
  url: string;
  pageUrl?: string;
  isSliced: boolean;
  skus: (Types.ObjectId | { toString: () => string })[];
  createdAt?: Date;
  updatedAt?: Date;
};

export function resolveSkugrPageUrl(pageUrl: string | undefined | null): string {
  return typeof pageUrl === "string" ? pageUrl : "";
}

export const toSkugrDto = (doc: SkugrDocLike) => ({
  _id: doc._id.toString(),
  konkName: doc.konkName,
  prodName: doc.prodName,
  title: doc.title,
  url: doc.url,
  pageUrl: resolveSkugrPageUrl(doc.pageUrl),
  isSliced: doc.isSliced,
  skus: doc.skus.map((id) => id.toString()),
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

export type SkugrWithoutSkusDto = Omit<ReturnType<typeof toSkugrDto>, "skus">;

export const toSkugrWithoutSkusDto = (doc: SkugrDocLike): SkugrWithoutSkusDto => ({
  _id: doc._id.toString(),
  konkName: doc.konkName,
  prodName: doc.prodName,
  title: doc.title,
  url: doc.url,
  pageUrl: resolveSkugrPageUrl(doc.pageUrl),
  isSliced: doc.isSliced,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});
