import { Request, Response } from "express";
import { normalizeCompetitorName } from "../../../slices/config/excludedCompetitors.js";
import { postAirClientFillPageController } from "../post-air-client-fill-page/postAirClientFillPageController.js";

/**
 * @desc    Refill одной страницы группы Air по разобранным карточкам
 * @route   POST /api/skugrs/client/:konkName/id/:id/fill-page
 */
export const postClientFillPageController = async (req: Request, res: Response): Promise<void> => {
  const konkName = normalizeCompetitorName(String(req.params.konkName ?? ""));
  if (konkName === "air") {
    await postAirClientFillPageController(req, res);
    return;
  }
  res.status(400).json({ message: "Unsupported client fill konk" });
};
