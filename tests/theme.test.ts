import { describe, expect, it } from "vitest";
import { DEFAULT_THEME, parseTheme, resolveTheme } from "@/lib/theme";
import { DEFAULT_THEME_ID, THEME_IDS } from "@/lib/themes";

describe("parseTheme", () => {
  it("accepts every catalog theme id", () => {
    for (const id of THEME_IDS) {
      expect(parseTheme(id)).toBe(id);
    }
    expect(parseTheme("")).toBeNull();
    expect(parseTheme("auto")).toBeNull();
    expect(parseTheme("unknown")).toBeNull();
  });
});

describe("resolveTheme", () => {
  it("defaults to dark when missing or invalid", () => {
    expect(DEFAULT_THEME).toBe("dark");
    expect(DEFAULT_THEME_ID).toBe("dark");
    expect(resolveTheme(null)).toBe("dark");
    expect(resolveTheme("")).toBe("dark");
    expect(resolveTheme("light")).toBe("light");
    expect(resolveTheme("ocean")).toBe("ocean");
  });
});
