import { Request, Response } from "express";
import { postPromUaClientFillPageSchema } from "./schemas/postPromUaClientFillPageSchema.js";
import { postPromUaClientFillPageUtil } from "./utils/postPromUaClientFillPageUtil.js";

/**
 * @desc    Refill одной страницы Prom-группы из HTML first-party листинга
 * @route   POST /api/skugrs/client/:konkName/id/:id/fill-page
 */
export const postPromUaClientFillPageController = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const parseResult = postPromUaClientFillPageSchema.safeParse({
    konkName: req.params.konkName,
    id: req.params.id,
    sourceUrl: req.body?.sourceUrl,
    pageUrl: req.body?.pageUrl,
    html: req.body?.html,
  });
  if (!parseResult.success) {
    res.status(400).json({
      message: "Validation error",
      errors: parseResult.error.issues,
    });
    return;
  }

  const result = await postPromUaClientFillPageUtil(parseResult.data);

  if (!result.ok) {
    if (result.code === "SKUGR_NOT_FOUND") {
      res.status(404).json({ message: result.message });
      return;
    }
    if (result.code === "PARSE_FAILED") {
      res.status(422).json({ message: result.message, code: result.code });
      return;
    }
    res.status(400).json({ message: result.message, code: result.code });
    return;
  }

  res.status(200).json({
    message: "Prom client skugr page filled successfully",
    data: {
      stats: result.stats,
      nextPageUrl: result.nextPageUrl,
      productsOnPage: result.productsOnPage,
    },
  });
};
