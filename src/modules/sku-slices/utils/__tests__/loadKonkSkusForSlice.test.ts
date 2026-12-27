import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../skus/models/Sku.js", () => ({
  Sku: { find: vi.fn() },
}));

import { Sku } from "../../../skus/models/Sku.js";
import { loadKonkSkusForSlice } from "../loadKonkSkusForSlice.js";

describe("loadKonkSkusForSlice", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads all konk skus", async () => {
    const rows = [{ _id: { toString: () => "s1" }, productId: "partymall-1", url: "u" }];
    vi.mocked(Sku.find).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue(rows),
      }),
    } as never);
    const result = await loadKonkSkusForSlice("partymall");
    expect(Sku.find).toHaveBeenCalledWith({ konkName: "partymall" });
    expect(result).toEqual(rows);
  });
});
