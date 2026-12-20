import { Box, IBox } from "../../../models/Box.js";
import { buildBoxSearchFilter } from "../../../utils/buildBoxSearchFilter.js";
import { GetBoxesQuery } from "../schemas/getBoxesSchema.js";

type GetBoxesResult = {
  boxes: IBox[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export const getBoxesUtil = async ({
  page,
  limit,
  search,
}: GetBoxesQuery): Promise<GetBoxesResult> => {
  const filter = buildBoxSearchFilter(search);

  const boxes = (await Box.find(filter)
    .sort({ artikul: 1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .lean()) as IBox[];

  const total = await Box.countDocuments(filter);
  const totalPages = Math.ceil(total / limit);

  return {
    boxes,
    pagination: {
      page,
      limit,
      total,
      totalPages,
    },
  };
};
