import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../utils/delay.js", () => ({
  delay: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../../../slices/utils/competitorScrapeThrottle.js", () => ({
  resolveInterUnitDelayMs: vi.fn(),
}));

import { delay } from "../../../../utils/delay.js";
import { resolveInterUnitDelayMs } from "../../../slices/utils/competitorScrapeThrottle.js";
import { delayBetweenGroupSliceUnits } from "../delayBetweenGroupSliceUnits.js";

describe("delayBetweenGroupSliceUnits", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("delays when inter-unit jitter is positive", async () => {
    vi.mocked(resolveInterUnitDelayMs).mockReturnValue(25_000);
    await delayBetweenGroupSliceUnits("partymall");
    expect(resolveInterUnitDelayMs).toHaveBeenCalledWith("partymall", "groupSlicePage");
    expect(delay).toHaveBeenCalledWith(25_000);
  });

  it("skips delay when jitter is missing or zero", async () => {
    vi.mocked(resolveInterUnitDelayMs).mockReturnValue(null);
    await delayBetweenGroupSliceUnits("partymall");
    vi.mocked(resolveInterUnitDelayMs).mockReturnValue(0);
    await delayBetweenGroupSliceUnits("partymall");
    expect(delay).not.toHaveBeenCalled();
  });
});
