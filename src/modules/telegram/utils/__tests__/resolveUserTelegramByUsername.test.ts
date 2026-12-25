import { beforeEach, describe, expect, it } from "vitest";
import { createTestUser } from "../../../../test/setup.js";
import User from "../../../auth/models/User.js";
import { resolveUserTelegramByUsername } from "../resolveUserTelegramByUsername.js";

describe("resolveUserTelegramByUsername", () => {
  beforeEach(async () => {
    await User.deleteMany({});
  });

  it("returns telegram when user exists", async () => {
    await createTestUser({ username: "sklad1", telegram: "@sklad1" });
    await expect(resolveUserTelegramByUsername("sklad1")).resolves.toEqual({
      status: "ok",
      telegram: "@sklad1",
    });
  });

  it("trims username and telegram", async () => {
    await createTestUser({ username: "sklad2", telegram: "  12345  " });
    await expect(resolveUserTelegramByUsername("  sklad2  ")).resolves.toEqual({
      status: "ok",
      telegram: "12345",
    });
  });

  it("returns user_not_found when username is missing", async () => {
    await expect(resolveUserTelegramByUsername("ghost")).resolves.toEqual({
      status: "user_not_found",
    });
  });

  it("returns telegram_missing when telegram is absent", async () => {
    await createTestUser({ username: "notelega" });
    await expect(resolveUserTelegramByUsername("notelega")).resolves.toEqual({
      status: "telegram_missing",
    });
  });

  it("returns telegram_missing when telegram is blank", async () => {
    await createTestUser({ username: "blanktg", telegram: "   " });
    await expect(resolveUserTelegramByUsername("blanktg")).resolves.toEqual({
      status: "telegram_missing",
    });
  });
});
