import { Request, Response } from "express";
import { isClientSkugrFillKonk } from "../../../slices/config/clientIngestKonks.js";
import { getClientSkugrPendingUtil } from "../get-air-client-pending/utils/getAirClientSkugrPendingUtil.js";

/**
 * @desc    Очередь товарных групп client-ingest для refill
 * @route   GET /api/skugrs/client/:konkName/pending
 */
export const getClientSkugrPendingController = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const konkName = String(req.params.konkName ?? "").trim();
  if (!isClientSkugrFillKonk(konkName)) {
    res.status(400).json({ message: "Unsupported client fill konk" });
    return;
  }

  const result = await getClientSkugrPendingUtil(konkName);

  res.status(200).json({
    message: "Client skugr pending retrieved successfully",
    data: {
      items: result.items,
    },
  });
};
