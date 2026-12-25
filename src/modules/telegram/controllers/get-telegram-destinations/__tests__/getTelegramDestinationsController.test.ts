import { Request, Response } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/getTelegramDestinationsUtil.js", () => ({
  getTelegramDestinationsUtil: vi.fn(),
}));

import { getTelegramDestinationsController } from "../getTelegramDestinationsController.js";
import { getTelegramDestinationsUtil } from "../utils/getTelegramDestinationsUtil.js";

describe("getTelegramDestinationsController", () => {
  let res: Response;
  let responseJson: Record<string, unknown>;
  let responseStatus: { code?: number };

  beforeEach(() => {
    vi.mocked(getTelegramDestinationsUtil).mockReset();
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

  it("200 returns destinations", async () => {
    vi.mocked(getTelegramDestinationsUtil).mockReturnValue([
      { key: "defs", title: "Дефициты", requiresUsername: false },
    ]);
    await getTelegramDestinationsController({} as Request, res);
    expect(responseStatus.code).toBe(200);
    expect(responseJson).toEqual({
      message: "Telegram destinations retrieved successfully",
      data: [{ key: "defs", title: "Дефициты", requiresUsername: false }],
    });
  });

  it("500 when util throws", async () => {
    vi.mocked(getTelegramDestinationsUtil).mockImplementation(() => {
      throw new Error("catalog fail");
    });
    await getTelegramDestinationsController({} as Request, res);
    expect(responseStatus.code).toBe(500);
    expect(responseJson.message).toBe("Server error");
  });
});
