import mongoose, { type AnyBulkWriteOperation } from "mongoose";
import { NEWSKU_PROD_NAME } from "../../skus/constants/newskuProdName.js";
import { Sku } from "../../skus/models/Sku.js";
import { toCanonicalSkuProductId } from "../../skus/utils/toCanonicalSkuProductId.js";
import type { GroupBrowserProduct } from "../../browser/group-products/types.js";
import type { ISkugr } from "../models/Skugr.js";
import { Skugr } from "../models/Skugr.js";
import { classifyFillListingRow } from "./classifyFillListingRow.js";
import { decideFillMembership } from "./decideFillMembership.js";

const BULK_WRITE_CHUNK_SIZE = 500;

type SkuIdentityRow = {
  _id: mongoose.Types.ObjectId;
  url: string;
  productId: string;
  artikul: string;
  prodName: string;
};

export type FillSkugrSkusFromBrowserStats = {
  fetched: number;
  dedupedByUrl: number;
  skippedAlreadyInGroup: number;
  skippedNoProductId: number;
  skippedProductIdConflict: number;
  skippedNonNewskuManufacturer: number;
  promotedFromNewsku: number;
  linkedExisting: number;
  updatedUrl: number;
  created: number;
};

export type FillSkugrSkusFromBrowserResult = {
  skugr: ISkugr;
  stats: FillSkugrSkusFromBrowserStats;
};

const emptyStatsTail = {
  skippedProductIdConflict: 0,
  skippedNonNewskuManufacturer: 0,
  promotedFromNewsku: 0,
  linkedExisting: 0,
  updatedUrl: 0,
  created: 0,
} as const;

/**
 * Привязывает/создаёт Sku по уже распарсенным карточкам листинга. Без сети.
 * Совпадение productId и непустого artikul при новом URL переписывает ссылку существующего Sku.
 */
export async function fillSkugrSkusFromProductsUtil(
  skugr: ISkugr,
  products: GroupBrowserProduct[],
): Promise<FillSkugrSkusFromBrowserResult | null> {
  const skugrId = skugr._id.toString();

  let skippedNoProductId = 0;
  const byUrl = new Map<string, GroupBrowserProduct>();
  for (const p of products) {
    const rawPid = p.productId?.trim() ?? "";
    if (!rawPid) {
      skippedNoProductId += 1;
      continue;
    }
    byUrl.set(p.url, p);
  }
  const deduped = [...byUrl.values()];
  const dedupedByUrl = products.length - skippedNoProductId - deduped.length;

  let skippedAlreadyInGroup = 0;

  if (deduped.length === 0) {
    return {
      skugr,
      stats: {
        fetched: products.length,
        dedupedByUrl,
        skippedAlreadyInGroup: 0,
        skippedNoProductId,
        ...emptyStatsTail,
      },
    };
  }

  const urls = deduped.map((row) => row.url);
  const canonicalByUrl = new Map<string, string>();
  for (const row of deduped) {
    canonicalByUrl.set(row.url, toCanonicalSkuProductId(skugr.konkName, row.productId.trim()));
  }
  const canonicalProductIds = [...new Set(canonicalByUrl.values())];

  const identityRows = await Sku.find({
    $or: [{ url: { $in: urls } }, { productId: { $in: canonicalProductIds } }],
  })
    .select("_id url productId artikul prodName")
    .lean<SkuIdentityRow[]>()
    .exec();

  const urlToExisting = new Map<string, SkuIdentityRow>();
  const ownerByProductId = new Map<string, SkuIdentityRow>();
  for (const row of identityRows) {
    urlToExisting.set(row.url, row);
    ownerByProductId.set(row.productId, row);
  }

  const groupSkuIdSet = new Set(skugr.skus.map((id) => id.toString()));
  const isNewskuGroup = skugr.prodName === NEWSKU_PROD_NAME;

  const linkIds: mongoose.Types.ObjectId[] = [];
  const promoteFromNewskuIds = new Set<string>();
  const pendingUrlByOwnerId = new Map<string, string>();
  let skippedNonNewskuManufacturer = 0;
  let skippedProductIdConflict = 0;

  const toInsert: Array<{
    konkName: string;
    prodName: string;
    productId: string;
    title: string;
    url: string;
    imageUrl: string;
  }> = [];

  const applyMembership = (existing: { _id: mongoose.Types.ObjectId; prodName: string }) => {
    const decision = decideFillMembership({
      skuId: existing._id.toString(),
      prodName: existing.prodName,
      groupSkuIds: groupSkuIdSet,
      isNewskuGroup,
    });
    if (decision.kind === "already-in-group") {
      skippedAlreadyInGroup += 1;
      return;
    }
    if (decision.kind === "skip-non-newsku") {
      skippedNonNewskuManufacturer += 1;
      return;
    }
    if (decision.promoteFromNewsku) {
      promoteFromNewskuIds.add(existing._id.toString());
    }
    linkIds.push(existing._id);
  };

  for (const row of deduped) {
    const canonicalPid = canonicalByUrl.get(row.url) ?? "";
    const urlOwner = urlToExisting.get(row.url);
    const pidOwner = ownerByProductId.get(canonicalPid);
    const kind = classifyFillListingRow({
      row,
      ...(urlOwner && { urlOwner: { id: urlOwner._id.toString(), url: urlOwner.url } }),
      ...(pidOwner && {
        pidOwner: {
          id: pidOwner._id.toString(),
          url: pidOwner.url,
          artikul: pidOwner.artikul,
        },
      }),
    });

    if (kind === "conflict") {
      skippedProductIdConflict += 1;
      continue;
    }
    if (kind === "link-url-owner" && urlOwner) {
      applyMembership(urlOwner);
      continue;
    }
    if (kind === "retarget" && pidOwner) {
      pendingUrlByOwnerId.set(pidOwner._id.toString(), row.url);
      applyMembership(pidOwner);
      continue;
    }

    toInsert.push({
      konkName: skugr.konkName,
      prodName: skugr.prodName,
      productId: canonicalPid,
      title: row.title,
      url: row.url,
      imageUrl: row.imageUrl,
    });
  }

  const uniqueToInsert: typeof toInsert = [];
  const seenBatchPid = new Set<string>();
  for (const doc of toInsert) {
    if (seenBatchPid.has(doc.productId)) {
      skippedProductIdConflict += 1;
      continue;
    }
    seenBatchPid.add(doc.productId);
    uniqueToInsert.push(doc);
  }

  const insertProductIds = [...new Set(uniqueToInsert.map((d) => d.productId))];
  const takenByProductId =
    insertProductIds.length === 0
      ? []
      : await Sku.find({
          productId: { $in: insertProductIds },
        })
          .select("productId url")
          .lean()
          .exec();
  const takenPidSet = new Set(takenByProductId.map((d) => d.productId));

  const toInsertFiltered = uniqueToInsert.filter((doc) => {
    if (!takenPidSet.has(doc.productId)) return true;
    const owner = takenByProductId.find((t) => t.productId === doc.productId);
    if (owner?.url === doc.url) return true;
    skippedProductIdConflict += 1;
    return false;
  });

  const updatedUrl = pendingUrlByOwnerId.size;
  const urlUpdateEntries = [...pendingUrlByOwnerId.entries()];
  for (let i = 0; i < urlUpdateEntries.length; i += BULK_WRITE_CHUNK_SIZE) {
    const chunk = urlUpdateEntries.slice(i, i + BULK_WRITE_CHUNK_SIZE);
    const operations: AnyBulkWriteOperation[] = chunk.map(([id, url]) => ({
      updateOne: {
        filter: { _id: new mongoose.Types.ObjectId(id) },
        update: { $set: { url } },
      },
    }));
    await Sku.bulkWrite(operations, { ordered: false });
  }

  const promotedFromNewsku = promoteFromNewskuIds.size;
  if (promoteFromNewskuIds.size > 0) {
    const oidList = [...promoteFromNewskuIds].map((id) => new mongoose.Types.ObjectId(id));
    await Sku.updateMany(
      { _id: { $in: oidList }, prodName: NEWSKU_PROD_NAME },
      { $set: { prodName: skugr.prodName } },
    ).exec();
  }

  const insertedIds: mongoose.Types.ObjectId[] = [];

  for (let i = 0; i < toInsertFiltered.length; i += BULK_WRITE_CHUNK_SIZE) {
    const chunk = toInsertFiltered.slice(i, i + BULK_WRITE_CHUNK_SIZE);
    const operations: AnyBulkWriteOperation[] = chunk.map((doc) => ({
      insertOne: { document: doc },
    }));
    const result = await Sku.bulkWrite(operations, { ordered: false });
    const chunkIds = Object.values(result.insertedIds) as mongoose.Types.ObjectId[];
    insertedIds.push(...chunkIds);
  }

  const combined = [...linkIds, ...insertedIds];
  if (combined.length > 0) {
    await Skugr.updateOne({ _id: skugr._id }, { $addToSet: { skus: { $each: combined } } }).exec();
  }

  const updated = await Skugr.findById(skugrId).exec();
  if (!updated) {
    return null;
  }

  return {
    skugr: updated,
    stats: {
      fetched: products.length,
      dedupedByUrl,
      skippedAlreadyInGroup,
      skippedNoProductId,
      skippedProductIdConflict,
      skippedNonNewskuManufacturer,
      promotedFromNewsku,
      linkedExisting: linkIds.length,
      updatedUrl,
      created: insertedIds.length,
    },
  };
}
