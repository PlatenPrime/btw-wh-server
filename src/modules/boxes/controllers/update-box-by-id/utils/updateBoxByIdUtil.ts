import { Box, IBox } from "../../../models/Box.js";
import { ensureArtExistsUtil } from "../../../utils/ensureArtExistsUtil.js";
import { ensureBarcodesAvailableUtil } from "../../../utils/ensureBarcodesAvailableUtil.js";
import { isDuplicateKeyError } from "../../../utils/isDuplicateKeyError.js";

export type UpdateBoxByIdUtilInput = {
  id: string;
  artikul?: string;
  barcodes?: string[];
  quants?: number[];
};

export type UpdateBoxByIdUtilResult =
  | { status: "updated"; box: IBox }
  | { status: "not_found" }
  | { status: "art_not_found" }
  | { status: "barcode_conflict" };

export const updateBoxByIdUtil = async (
  input: UpdateBoxByIdUtilInput,
): Promise<UpdateBoxByIdUtilResult> => {
  const existing = await Box.findById(input.id);
  if (!existing) {
    return { status: "not_found" };
  }

  if (input.artikul !== undefined) {
    const artExists = await ensureArtExistsUtil(input.artikul);
    if (!artExists) {
      return { status: "art_not_found" };
    }
  }

  if (input.barcodes !== undefined) {
    const barcodesAvailable = await ensureBarcodesAvailableUtil(input.barcodes, input.id);
    if (!barcodesAvailable) {
      return { status: "barcode_conflict" };
    }
  }

  const update: Partial<Pick<IBox, "artikul" | "barcodes" | "quants">> = {};
  if (input.artikul !== undefined) update.artikul = input.artikul;
  if (input.barcodes !== undefined) update.barcodes = input.barcodes;
  if (input.quants !== undefined) update.quants = input.quants;

  if (Object.keys(update).length === 0) {
    return { status: "updated", box: existing };
  }

  try {
    const box = await Box.findByIdAndUpdate(input.id, update, {
      returnDocument: "after",
      runValidators: true,
    });
    if (!box) {
      return { status: "not_found" };
    }
    return { status: "updated", box };
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return { status: "barcode_conflict" };
    }
    throw error;
  }
};
