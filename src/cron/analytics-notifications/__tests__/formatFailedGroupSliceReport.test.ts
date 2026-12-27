import { describe, expect, it } from "vitest";
import {
  TELEGRAM_MESSAGE_MAX_CHARS,
  chunkTelegramMessage,
} from "../../../utils/telegram/chunkTelegramMessage.js";
import { formatFailedGroupSliceReport } from "../formatFailedGroupSliceReport.js";

describe("formatFailedGroupSliceReport", () => {
  it("lists konk, count and group urls", () => {
    const text = formatFailedGroupSliceReport({
      konkName: "partymall",
      context: "night",
      failedGroups: [{ skugrId: "g1", url: "https://partymall.ua/g1" }],
    });
    expect(text).toContain("partymall");
    expect(text).toContain("Failed groups: 1");
    expect(text).toContain("g1 https://partymall.ua/g1");
  });

  it("uses compensation header and empty url placeholder", () => {
    const text = formatFailedGroupSliceReport({
      konkName: "partymall",
      context: "compensation",
      failedGroups: [{ skugrId: "g2", url: "  " }],
    });
    expect(text).toContain("Compensation group listings failed");
    expect(text).toContain("g2 (empty url)");
  });

  it("chunks a long list under telegram limit", () => {
    const failedGroups = Array.from({ length: 200 }, (_, i) => ({
      skugrId: `g${i}`,
      url: `https://partymall.ua/group-${i}-with-a-reasonably-long-path`,
    }));
    const text = formatFailedGroupSliceReport({
      konkName: "partymall",
      context: "night",
      failedGroups,
    });
    const chunks = chunkTelegramMessage(text);
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(TELEGRAM_MESSAGE_MAX_CHARS);
    }
  });
});
