import { Box, IBox } from "../../../models/Box.js";

export const getBoxesByArtikulUtil = async (artikul: string): Promise<IBox[]> => {
  const boxes = await Box.find({ artikul }).sort({ createdAt: 1 }).lean();
  return boxes as IBox[];
};
