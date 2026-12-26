import { enumerateSliceDates } from "../../../../slices/utils/enumerateSliceDates.js";
import {
  reviewPackFlipPlateausUtil,
  type PackFlipPlateauReviewResult,
} from "../../../utils/reviewPackFlipPlateausUtil.js";
import type { GetPackFlipReviewInput } from "../schemas/getPackFlipReviewSchema.js";

export type PackFlipReviewApiData = PackFlipPlateauReviewResult;

export async function getPackFlipReviewUtil(
  input: GetPackFlipReviewInput,
): Promise<PackFlipReviewApiData> {
  const dates = enumerateSliceDates(input.dateFrom, input.dateTo);
  return reviewPackFlipPlateausUtil({
    dates,
    konkName: input.konkName,
  });
}
