import { Box, IBox } from "../../../models/Box.js";

export const deleteBoxByIdUtil = async (id: string): Promise<IBox | null> => {
  const box = await Box.findByIdAndDelete(id);
  return box;
};
