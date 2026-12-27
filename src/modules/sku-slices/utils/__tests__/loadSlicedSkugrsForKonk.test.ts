import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadSlicedSkugrsForKonk } from "../loadSlicedSkugrsForKonk.js";

vi.mock("../../../skugrs/models/Skugr.js", () => ({
  Skugr: { find: vi.fn() },
}));

import { Skugr } from "../../../skugrs/models/Skugr.js";

describe("loadSlicedSkugrsForKonk", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads sliced groups with url and skus", async () => {
    const rows = [{ _id: { toString: () => "g1" }, url: "https://partymall.ua/g", skus: [] }];
    vi.mocked(Skugr.find).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue(rows),
      }),
    } as never);

    const result = await loadSlicedSkugrsForKonk("partymall");
    expect(Skugr.find).toHaveBeenCalledWith({ konkName: "partymall", isSliced: true });
    expect(result).toEqual(rows);
  });
});
