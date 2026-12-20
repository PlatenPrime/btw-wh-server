import { Box, IBox } from "../../../models/Box.js";

export const getBoxByIdUtil = async (id: string): Promise<IBox | null> => {
  const box = await Box.findById(id);
  return box;
};
