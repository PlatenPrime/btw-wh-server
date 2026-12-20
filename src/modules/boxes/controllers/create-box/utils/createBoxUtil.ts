import { Box, IBox } from "../../../models/Box.js";
import { ensureArtExistsUtil } from "../../../utils/ensureArtExistsUtil.js";
import { ensureBarcodesAvailableUtil } from "../../../utils/ensureBarcodesAvailableUtil.js";
import { isDuplicateKeyError } from "../../../utils/isDuplicateKeyError.js";

export type CreateBoxUtilInput = {
  artikul: string;
  barcodes: string[];
  quants: number[];
};

export type CreateBoxUtilResult =
  { status: "created"; box: IBox } | { status: "art_not_found" } | { status: "barcode_conflict" };

export const createBoxUtil = async (input: CreateBoxUtilInput): Promise<CreateBoxUtilResult> => {
  const artExists = await ensureArtExistsUtil(input.artikul);
  if (!artExists) {
    return { status: "art_not_found" };
  }

  const barcodesAvailable = await ensureBarcodesAvailableUtil(input.barcodes);
  if (!barcodesAvailable) {
    return { status: "barcode_conflict" };
  }

  try {
    const box = await Box.create({
      artikul: input.artikul,
      barcodes: input.barcodes,
      quants: input.quants,
    });
    return { status: "created", box };
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return { status: "barcode_conflict" };
    }
    throw error;
  }
};
