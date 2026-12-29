import { Request, Response } from "express";
import { getBalun2027StockSchema } from "../utils/getBalun2027StockSchema.js";
import { getBalun2027StockData } from "../utils/getBalun2027StockData.js";
import { logBrowserError } from "../../utils/browserRequest.js";

/**
 * @desc    Получить остатки и цену товара с сайта Balun 2027 по ссылке на страницу товара
 * @route   GET /api/browser/balun2027/stock?link=<url>
 */
export const getBalun2027StockController = async (req: Request, res: Response): Promise<void> => {
  try {
    const link = req.query.link;
    const parseResult = getBalun2027StockSchema.safeParse({ link });

    if (!parseResult.success) {
      res.status(400).json({
        message: "Validation error",
        errors: parseResult.error.issues,
      });
      return;
    }

    const data = await getBalun2027StockData(parseResult.data.link);
    if (data.stock === -1 && data.price === -1) {
      res.status(404).json({
        message: "Товар не найден или данные недоступны",
      });
      return;
    }

    res.status(200).json({
      message: "Balun2027 stock retrieved successfully",
      data,
    });
  } catch (error) {
    logBrowserError("Error fetching Balun2027 stock by link:", error);
    if (!res.headersSent) {
      res.status(500).json({
        message: "Server error",
        error: process.env.NODE_ENV === "development" ? error : undefined,
      });
    }
  }
};
