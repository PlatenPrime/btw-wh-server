import { describe, expect, it } from "vitest";
import { TELEGRAM_DESTINATION_CATALOG } from "../../../../constants/telegramDestinations.js";
import { getTelegramDestinationsUtil } from "../getTelegramDestinationsUtil.js";

describe("getTelegramDestinationsUtil", () => {
  it("returns a copy of the destination catalog", () => {
    const result = getTelegramDestinationsUtil();
    expect(result).toEqual([...TELEGRAM_DESTINATION_CATALOG]);
    expect(result).not.toBe(TELEGRAM_DESTINATION_CATALOG);
  });

  it("does not expose chat ids", () => {
    const serialized = JSON.stringify(getTelegramDestinationsUtil());
    expect(serialized).not.toMatch(/chatId|CHAT_ID|-100/);
  });
});
