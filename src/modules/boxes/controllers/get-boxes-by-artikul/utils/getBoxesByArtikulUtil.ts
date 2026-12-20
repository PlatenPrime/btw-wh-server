import { Box, IBox } from "../../../models/Box.js";

export const getBoxesByArtikulUtil = async (artikul: string): Promise<IBox[]> => {
  const boxes = await Box.find({ artikul }).sort({ artikul: 1, _id: 1 }).lean();
  return boxes as IBox[];
};
