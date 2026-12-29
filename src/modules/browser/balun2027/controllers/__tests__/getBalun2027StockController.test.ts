import { Request, Response } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getBalun2027StockController } from "../getBalun2027StockController.js";
import { getBalun2027StockData } from "../../utils/getBalun2027StockData.js";

vi.mock("../../utils/getBalun2027StockData.js");

describe("getBalun2027StockController", () => {
  let res: Response;
  let responseJson: Record<string, unknown>;
  let responseStatus: { code?: number };

  beforeEach(() => {
    vi.mocked(getBalun2027StockData).mockReset();
    responseJson = {};
    responseStatus = {};
    res = {
      status(code: number) {
        responseStatus.code = code;
        return this;
      },
      json(data: unknown) {
        responseJson = data as Record<string, unknown>;
        return this;
      },
      headersSent: false,
    } as unknown as Response;
  });

  it("400 when link invalid (empty)", async () => {
    const req = { query: { link: "" } } as unknown as Request;
    await getBalun2027StockController(req, res);
    expect(responseStatus.code).toBe(400);
    expect(getBalun2027StockData).not.toHaveBeenCalled();
  });

  it("404 when product not found", async () => {
    vi.mocked(getBalun2027StockData).mockResolvedValue({ stock: -1, price: -1 });
    const req = {
      query: { link: "https://balun.ua/missing" },
    } as unknown as Request;

    await getBalun2027StockController(req, res);

    expect(responseStatus.code).toBe(404);
    expect(responseJson.message).toBe("Товар не найден или данные недоступны");
  });

  it("200 returns stock data", async () => {
    const mockData = {
      stock: 189,
      price: 32.14,
      title: "Ведмедик",
      artikul: "02064",
    };
    vi.mocked(getBalun2027StockData).mockResolvedValue(mockData);

    const req = {
      query: { link: "https://balun.ua/p" },
    } as unknown as Request;

    await getBalun2027StockController(req, res);

    expect(responseStatus.code).toBe(200);
    expect(responseJson.message).toBe("Balun2027 stock retrieved successfully");
    expect(responseJson.data).toEqual(mockData);
  });

  it("500 when service throws", async () => {
    vi.mocked(getBalun2027StockData).mockRejectedValue(new Error("Service error"));
    const req = { query: { link: "https://balun.ua/p" } } as unknown as Request;
    await getBalun2027StockController(req, res);
    expect(responseStatus.code).toBe(500);
    expect(responseJson.message).toBe("Server error");
  });
});
