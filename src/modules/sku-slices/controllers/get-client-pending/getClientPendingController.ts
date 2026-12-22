import { Request, Response } from "express";
import { isClientSliceIngestKonk } from "../../../slices/config/clientIngestKonks.js";
import { getClientPendingUtil } from "../get-air-client-pending/utils/getAirClientPendingUtil.js";

/**
 * @desc    Очередь SKU client-ingest без валидного среза на сегодня (Kyiv)
 * @route   GET /api/sku-slices/client/:konkName/pending
 */
export const getClientPendingController = async (req: Request, res: Response): Promise<void> => {
  const konkName = String(req.params.konkName ?? "").trim();
  if (!isClientSliceIngestKonk(konkName)) {
    res.status(400).json({ message: "Unsupported client ingest konk" });
    return;
  }

  const result = await getClientPendingUtil(konkName);

  res.status(200).json({
    message: "Client pending retrieved successfully",
    data: {
      date: result.date,
      items: result.items,
      rotation: result.rotation,
    },
  });
};
