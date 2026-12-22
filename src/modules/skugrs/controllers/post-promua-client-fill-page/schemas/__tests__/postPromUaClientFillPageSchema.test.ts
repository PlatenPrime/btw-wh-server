import { describe, expect, it } from "vitest";
import { postPromUaClientFillPageSchema } from "../postPromUaClientFillPageSchema.js";

describe("postPromUaClientFillPageSchema", () => {
  const valid = {
    konkName: "balun",
    id: "507f1f77bcf86cd799439011",
    sourceUrl: "https://balun.com.ua/ua/g1",
    pageUrl: "https://balun.com.ua/ua/g1/page_2",
    html: "<html>ok</html>",
  };

  it("accepts Prom listing html payload", () => {
    expect(postPromUaClientFillPageSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects air konk", () => {
    expect(postPromUaClientFillPageSchema.safeParse({ ...valid, konkName: "air" }).success).toBe(
      false,
    );
  });

  it("rejects empty html", () => {
    expect(postPromUaClientFillPageSchema.safeParse({ ...valid, html: "" }).success).toBe(false);
  });
});
