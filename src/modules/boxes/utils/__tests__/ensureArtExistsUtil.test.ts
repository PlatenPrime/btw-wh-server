import { beforeEach, describe, expect, it } from "vitest";
import { Art } from "../../../arts/models/Art.js";
import { ensureArtExistsUtil } from "../ensureArtExistsUtil.js";

describe("ensureArtExistsUtil", () => {
  beforeEach(async () => {
    await Art.deleteMany({});
  });

  it("returns true when art exists", async () => {
    await Art.create({ artikul: "1234-5678", zone: "A1" });
    await expect(ensureArtExistsUtil("1234-5678")).resolves.toBe(true);
  });

  it("returns false when art does not exist", async () => {
    await expect(ensureArtExistsUtil("1234-5678")).resolves.toBe(false);
  });
});
