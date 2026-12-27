import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../skugrs/models/Skugr.js", () => ({
  Skugr: { find: vi.fn() },
}));

import { Skugr } from "../../../skugrs/models/Skugr.js";
import { loadKonkSkugrsForGroupSlice } from "../loadKonkSkugrsForGroupSlice.js";

describe("loadKonkSkugrsForGroupSlice", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads all konk groups without isSliced filter", async () => {
    const rows = [{ _id: { toString: () => "g1" } }];
    vi.mocked(Skugr.find).mockReturnValue({
      exec: vi.fn().mockResolvedValue(rows),
    } as never);
    const result = await loadKonkSkugrsForGroupSlice("partymall");
    expect(Skugr.find).toHaveBeenCalledWith({ konkName: "partymall" });
    expect(result).toEqual(rows);
  });
});
