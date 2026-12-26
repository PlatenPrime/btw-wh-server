import { describe, expect, it } from "vitest";

import { extractImports } from "../extractImports.js";

describe("extractImports", () => {
  it("collects static import, re-export, dynamic import and vi.mock specifiers", () => {
    const source = `
      import { foo } from "./foo.js";
      import type { Bar } from "./bar.js";
      export { baz } from "./baz.js";
      export * from "./qux.js";
      const loaded = await import("./dyn.js");
      vi.mock("./mocked.js", () => ({ foo: vi.fn() }));
      vi.doMock("./doMocked.js");
      type Mod = typeof import("./typed.js");
    `;

    expect(extractImports(source, "sample.ts").sort()).toEqual(
      [
        "./bar.js",
        "./baz.js",
        "./doMocked.js",
        "./dyn.js",
        "./foo.js",
        "./mocked.js",
        "./qux.js",
        "./typed.js",
      ].sort(),
    );
  });

  it("ignores dynamic imports without a string literal", () => {
    expect(extractImports("await import(variable);", "sample.ts")).toEqual([]);
  });

  it("parses javascript chrome-extension files", () => {
    expect(
      extractImports('import { parse } from "./parseAirListing.js";', "contentAir.js"),
    ).toEqual(["./parseAirListing.js"]);
  });

  it("parses tsx and jsx and ignores non-literal mocks", () => {
    expect(extractImports('import { x } from "./x.js";', "view.tsx")).toEqual(["./x.js"]);
    expect(extractImports('import { y } from "./y.js";', "view.jsx")).toEqual(["./y.js"]);
    expect(extractImports("vi.mock(dynamicPath); export { z };", "sample.mts")).toEqual([]);
    expect(extractImports("await import(`./tpl.js`);", "sample.cts")).toEqual(["./tpl.js"]);
  });
});
