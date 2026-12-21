import { describe, expect, it } from "vitest";
import { DEFAULT_THEME, parseTheme, resolveTheme } from "@/lib/theme";
import {
  DEFAULT_THEME_ID,
  THEMES,
  THEME_IDS,
  getThemeDefinition,
  themeDocumentStyle,
} from "@/lib/themes";

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

function channel(value: number): number {
  const scaled = value / 255;
  return scaled <= 0.04045 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(hex: string): number {
  const value = hex.slice(1);
  const red = channel(Number.parseInt(value.slice(0, 2), 16));
  const green = channel(Number.parseInt(value.slice(2, 4), 16));
  const blue = channel(Number.parseInt(value.slice(4, 6), 16));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastRatio(foreground: string, background: string): number {
  const lighter = Math.max(relativeLuminance(foreground), relativeLuminance(background));
  const darker = Math.min(relativeLuminance(foreground), relativeLuminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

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

describe("theme catalog", () => {
  it("gives every theme background, foreground, and accent hex colors", () => {
    for (const theme of THEMES) {
      expect(theme.background).toMatch(HEX_COLOR);
      expect(theme.foreground).toMatch(HEX_COLOR);
      expect(theme.accent).toMatch(HEX_COLOR);
      expect(theme.accentForeground).toMatch(HEX_COLOR);
      expect(theme.accentHover).toMatch(HEX_COLOR);
    }
  });

  it("themeDocumentStyle sets document vars from the dark theme", () => {
    const dark = getThemeDefinition("dark");
    const { style } = themeDocumentStyle("dark");
    expect(style["--theme-bg"]).toBe(dark.background);
    expect(style["--theme-fg"]).toBe(dark.foreground);
    expect(style["--theme-accent"]).toBe(dark.accent);
    expect(style["--theme-accent"]).toBe("#c2410c");
    expect(style["--theme-accent-fg"]).toBe(dark.accentForeground);
    expect(style["--theme-accent-hover"]).toBe(dark.accentHover);
  });

  it("keeps brand orange on light and dark", () => {
    expect(getThemeDefinition("light").accent).toBe("#c2410c");
    expect(getThemeDefinition("dark").accent).toBe("#c2410c");
  });

  it("uses catalog accent colors per theme id", () => {
    expect(getThemeDefinition("light").accent).toBe("#c2410c");
    expect(getThemeDefinition("dark").accent).toBe("#c2410c");
    expect(getThemeDefinition("warm-dark").accent).toBe("#c026d3");
    expect(getThemeDefinition("high-contrast-light").accent).toBe("#000000");
    expect(getThemeDefinition("high-contrast-dark").accent).toBe("#ffffff");
    expect(getThemeDefinition("ocean").accent).toBe("#06b6d4");
    expect(getThemeDefinition("ocean").accentForeground).toBe("#082f49");
  });

  it("high-contrast-dark uses black text on white accent buttons", () => {
    expect(getThemeDefinition("high-contrast-dark").accentForeground).toBe("#000000");
  });

  it("catalog has at least four distinct accent colors", () => {
    const accents = new Set(THEMES.map((theme) => theme.accent));
    expect(accents.size).toBeGreaterThanOrEqual(4);
  });

  it("themeDocumentStyle sets ocean accent on --theme-accent", () => {
    const ocean = getThemeDefinition("ocean");
    const { style } = themeDocumentStyle("ocean");
    expect(style["--theme-accent"]).toBe(ocean.accent);
    expect(style["--theme-accent"]).toBe("#06b6d4");
    expect(style["--theme-accent-fg"]).toBe("#082f49");
  });

  it("meets WCAG AA contrast for text and button labels", () => {
    for (const theme of THEMES) {
      expect(contrastRatio(theme.foreground, theme.background)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.accentForeground, theme.accent)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.accentForeground, theme.accentHover)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.accent, theme.background)).toBeGreaterThanOrEqual(3);
    }
  });

  it("themeDocumentStyle sets warm-dark fuchsia accent", () => {
    const { style } = themeDocumentStyle("warm-dark");
    expect(style["--theme-accent"]).toBe("#c026d3");
  });

  it("themeDocumentStyle sets high-contrast-dark accent and accent foreground", () => {
    const { style } = themeDocumentStyle("high-contrast-dark");
    expect(style["--theme-accent"]).toBe("#ffffff");
    expect(style["--theme-accent-fg"]).toBe("#000000");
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
