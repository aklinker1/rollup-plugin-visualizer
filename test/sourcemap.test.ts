import { describe, expect, it } from "@jest/globals";
import path from "node:path";
import { getSourcemapModules } from "../dist/plugin/sourcemap.js";

const dir = path.resolve("dist");
const bundle = "chunks/app.js";
const sources = ["a.ts", "b.ts"];

function measure(code: string, mappings: string, sourceRoot?: string) {
  const map = { version: 3, names: [], sources, mappings, sourceRoot };
  return getSourcemapModules(bundle, { code, map }, dir);
}

describe("source map byte attribution", () => {
  it("skips blank mappings and unmapped prefixes on later lines", () => {
    // Line 1 starts in a.ts. Line 3 starts in b.ts at column 2.
    const modules = measure("a\nignored\n..b", "AAAA;;ECAA");
    expect(modules[path.join(dir, "chunks/a.ts")].renderedLength).toBe(2);
    expect(modules[path.join(dir, "chunks/b.ts")].renderedLength).toBe(1);
  });

  it("skips unmapped segments within a line and counts mapped UTF-8 bytes", () => {
    // Mapped at columns 2 and 5, with an unmapped segment at column 3.
    const modules = measure("..ü..葛", "EAAA,C,ECAA", "../../src");
    expect(modules[path.resolve("src/a.ts")].renderedLength).toBe(2);
    expect(modules[path.resolve("src/b.ts")].renderedLength).toBe(3);
  });

  it("does not charge an unmapped bundle footer to the last source", () => {
    // WXT's minified chunks can end with a one-field segment without a trailing semicolon.
    const modules = measure("ab;footer()", "AAAA,E");
    expect(modules[path.join(dir, "chunks/a.ts")].renderedLength).toBe(2);
  });

  it("applies an absolute source root only once", () => {
    const sourceRoot = path.resolve("src") + "/";
    const map = {
      version: 3,
      names: [],
      sources: ["a.ts", sourceRoot + "b.ts"],
      mappings: "AAAA,CCAA",
      sourceRoot,
    };
    const modules = getSourcemapModules(bundle, { code: "ab", map }, dir);
    expect(Object.keys(modules)).toEqual([path.resolve("src/a.ts"), path.resolve("src/b.ts")]);
  });

  it("leaves missing or empty source maps to the bundle fallback", () => {
    expect(getSourcemapModules(bundle, { code: "abc", map: null }, dir)).toEqual({});
    expect(measure("abc", "")).toEqual({});
  });
});
