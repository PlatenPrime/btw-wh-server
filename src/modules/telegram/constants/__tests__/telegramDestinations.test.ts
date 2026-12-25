import { describe, expect, it } from "vitest";
import {
  TELEGRAM_CHAT_DESTINATION_KEYS,
  TELEGRAM_DESTINATION_CATALOG,
  TELEGRAM_DESTINATION_KEYS,
  TELEGRAM_HTML_DESTINATIONS,
  TELEGRAM_MANUAL_MESSAGE_MAX_CHARS,
} from "../telegramDestinations.js";

describe("telegramDestinations", () => {
  it("lists all destination keys including user and kasa", () => {
    expect(TELEGRAM_DESTINATION_KEYS).toEqual([
      "platen",
      "defs",
      "analytics",
      "warehouse",
      "kasa",
      "user",
    ]);
  });

  it("chat destination keys exclude user", () => {
    expect(TELEGRAM_CHAT_DESTINATION_KEYS).toEqual([
      "platen",
      "defs",
      "analytics",
      "warehouse",
      "kasa",
    ]);
  });

  it("caps manual message length at 20000", () => {
    expect(TELEGRAM_MANUAL_MESSAGE_MAX_CHARS).toBe(20000);
  });

  it("marks platen and user as HTML destinations", () => {
    expect(TELEGRAM_HTML_DESTINATIONS.has("platen")).toBe(true);
    expect(TELEGRAM_HTML_DESTINATIONS.has("user")).toBe(true);
    expect(TELEGRAM_HTML_DESTINATIONS.has("defs")).toBe(false);
  });

  it("catalog covers every key and requires username only for user", () => {
    expect(TELEGRAM_DESTINATION_CATALOG.map((item) => item.key)).toEqual([
      ...TELEGRAM_DESTINATION_KEYS,
    ]);
    expect(TELEGRAM_DESTINATION_CATALOG.find((item) => item.key === "user")?.requiresUsername).toBe(
      true,
    );
    expect(
      TELEGRAM_DESTINATION_CATALOG.filter((item) => item.key !== "user").every(
        (item) => item.requiresUsername === false,
      ),
    ).toBe(true);
  });
});
