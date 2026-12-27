import type { ISkugr } from "../../skugrs/models/Skugr.js";
import { Skugr } from "../../skugrs/models/Skugr.js";

/**
 * Все группы конкурента — group-срез обходит их листинги, не только isSliced.
 */
export async function loadKonkSkugrsForGroupSlice(konkName: string): Promise<ISkugr[]> {
  return Skugr.find({ konkName }).exec();
}
