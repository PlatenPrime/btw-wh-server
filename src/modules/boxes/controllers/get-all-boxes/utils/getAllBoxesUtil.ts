import { Box, IBox } from "../../../models/Box.js";

export const getAllBoxesUtil = async (): Promise<IBox[]> => {
  const boxes = await Box.find().sort({ artikul: 1 }).lean();
  return boxes as IBox[];
};
