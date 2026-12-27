import { ISkugr, Skugr } from "../../../models/Skugr.js";

type UpdateSkugrByIdUtilInput = {
  id: string;
  konkName?: string;
  prodName?: string;
  title?: string;
  url?: string;
  pageUrl?: string;
  isSliced?: boolean;
};

export const updateSkugrByIdUtil = async (
  input: UpdateSkugrByIdUtilInput,
): Promise<ISkugr | null> => {
  const update: Partial<
    Pick<ISkugr, "konkName" | "prodName" | "title" | "url" | "pageUrl" | "isSliced">
  > = {};

  if (input.konkName !== undefined) update.konkName = input.konkName;
  if (input.prodName !== undefined) update.prodName = input.prodName;
  if (input.title !== undefined) update.title = input.title;
  if (input.url !== undefined) update.url = input.url;
  if (input.pageUrl !== undefined) update.pageUrl = input.pageUrl;
  if (input.isSliced !== undefined) update.isSliced = input.isSliced;

  if (Object.keys(update).length === 0) {
    return Skugr.findById(input.id);
  }

  const skugr = await Skugr.findByIdAndUpdate(input.id, update, {
    returnDocument: "after",
    runValidators: true,
  });

  return skugr;
};
