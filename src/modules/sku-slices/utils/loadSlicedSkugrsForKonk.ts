import { Skugr } from "../../skugrs/models/Skugr.js";

export type SlicedSkugrLean = {
  _id: { toString(): string };
  url?: string;
  skus?: Array<{ toString(): string }>;
};

/**
 * Группы конкурента с isSliced: true — источник URL листинга для group-среза.
 */
export async function loadSlicedSkugrsForKonk(konkName: string): Promise<SlicedSkugrLean[]> {
  return (await Skugr.find({ konkName, isSliced: true })
    .select("_id url skus")
    .lean()) as SlicedSkugrLean[];
}
