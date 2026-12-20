import { Box, IBox } from "../../../models/Box.js";

export const getBoxByBarcodeUtil = async (barcode: string): Promise<IBox | null> => {
  const box = await Box.findOne({ barcodes: barcode });
  return box;
};
