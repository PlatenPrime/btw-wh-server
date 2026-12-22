import { Request, Response } from "express";
import { isPromUaCompanySiteKonk } from "../../../slices/config/promUaCompanySiteKonks.js";
import { normalizeCompetitorName } from "../../../slices/config/excludedCompetitors.js";
import { postAirClientFillPageController } from "../post-air-client-fill-page/postAirClientFillPageController.js";
import { postPromUaClientFillPageController } from "../post-promua-client-fill-page/postPromUaClientFillPageController.js";

/**
 * @desc    Refill одной страницы группы: Air — карточки, Prom — HTML листинга
 * @route   POST /api/skugrs/client/:konkName/id/:id/fill-page
 */
export const postClientFillPageController = async (req: Request, res: Response): Promise<void> => {
  const konkName = normalizeCompetitorName(String(req.params.konkName ?? ""));
  if (konkName === "air") {
    await postAirClientFillPageController(req, res);
    return;
  }
  if (isPromUaCompanySiteKonk(konkName)) {
    await postPromUaClientFillPageController(req, res);
    return;
  }
  res.status(400).json({ message: "Unsupported client fill konk" });
};
