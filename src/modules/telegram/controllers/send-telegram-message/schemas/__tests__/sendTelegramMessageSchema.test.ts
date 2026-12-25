import { describe, expect, it } from "vitest";
import { TELEGRAM_MANUAL_MESSAGE_MAX_CHARS } from "../../../../constants/telegramDestinations.js";
import { sendTelegramMessageSchema } from "../sendTelegramMessageSchema.js";

describe("sendTelegramMessageSchema", () => {
  it("accepts chat destinations with a message", () => {
    for (const destination of ["platen", "defs", "analytics", "warehouse", "kasa"] as const) {
      const result = sendTelegramMessageSchema.safeParse({
        destination,
        message: "  hello  ",
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.message).toBe("hello");
      }
    }
  });

  it("accepts user destination with username", () => {
    const result = sendTelegramMessageSchema.safeParse({
      destination: "user",
      message: "ping",
      username: "  worker  ",
    });
    expect(result.success).toBe(true);
    if (result.success && result.data.destination === "user") {
      expect(result.data.username).toBe("worker");
    }
  });

  it("rejects empty and whitespace message", () => {
    expect(sendTelegramMessageSchema.safeParse({ destination: "defs", message: "" }).success).toBe(
      false,
    );
    expect(
      sendTelegramMessageSchema.safeParse({ destination: "defs", message: "   " }).success,
    ).toBe(false);
  });

  it("rejects unknown destination", () => {
    expect(
      sendTelegramMessageSchema.safeParse({ destination: "other", message: "hello" }).success,
    ).toBe(false);
  });

  it("rejects too long message", () => {
    expect(
      sendTelegramMessageSchema.safeParse({
        destination: "defs",
        message: "a".repeat(TELEGRAM_MANUAL_MESSAGE_MAX_CHARS + 1),
      }).success,
    ).toBe(false);
  });

  it("accepts message at max length", () => {
    expect(
      sendTelegramMessageSchema.safeParse({
        destination: "defs",
        message: "a".repeat(TELEGRAM_MANUAL_MESSAGE_MAX_CHARS),
      }).success,
    ).toBe(true);
  });

  it("rejects user destination without username", () => {
    expect(
      sendTelegramMessageSchema.safeParse({ destination: "user", message: "hello" }).success,
    ).toBe(false);
  });

  it("rejects username on non-user destination", () => {
    expect(
      sendTelegramMessageSchema.safeParse({
        destination: "defs",
        message: "hello",
        username: "worker",
      }).success,
    ).toBe(false);
  });
});
