import { describe, expect, it } from "vitest";
import { THEME_IDS } from "@/lib/themes";
import {
  assertScreenshotCatalog,
  DEFAULT_SCREENSHOT_BASE_URL,
  DEFAULT_SCREENSHOT_OUT_DIR,
  DEFAULT_SCREENSHOT_VIEWPORT,
  isLocalScreenshotBaseUrl,
  resolveScreenshotBaseUrl,
  SCREENSHOT_LOCALES,
  SCREENSHOT_SHOTS,
  screenshotFileName,
  type ScreenshotShot,
} from "../scripts/lib/screenshot-catalog";

describe("SCREENSHOT_SHOTS catalog", () => {
  it("is non-empty and passes assertScreenshotCatalog", () => {
    expect(SCREENSHOT_SHOTS.length).toBeGreaterThan(0);
    expect(() => assertScreenshotCatalog(SCREENSHOT_SHOTS)).not.toThrow();
  });

  it("has unique ids", () => {
    const ids = SCREENSHOT_SHOTS.map((shot) => shot.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("uses only known theme ids", () => {
    for (const shot of SCREENSHOT_SHOTS) {
      expect(THEME_IDS).toContain(shot.theme);
    }
  });

  it("includes the six requested pages", () => {
    const byId = Object.fromEntries(SCREENSHOT_SHOTS.map((shot) => [shot.id, shot]));
    expect(byId.login?.path).toBe("/login");
    expect(byId["admin-users"]?.path).toBe("/admin");
    expect(byId["student-progress"]?.path).toBe("/progress");
    expect(byId["teacher-progress"]?.path).toBe("/teacher/progress");
    expect(byId["flash-cards"]?.path).toBe("/apps/flash-cards");
    expect(byId["word-match"]?.path).toBe("/apps/word-match");
  });

  it("assigns six different themes across the initial shots", () => {
    const themes = SCREENSHOT_SHOTS.map((shot) => shot.theme);
    expect(new Set(themes).size).toBe(6);
  });

  it("writes viewport captures under pages/screenshots", () => {
    expect(DEFAULT_SCREENSHOT_OUT_DIR).toBe("pages/screenshots");
    expect(DEFAULT_SCREENSHOT_VIEWPORT).toEqual({ width: 390, height: 844 });
    for (const shot of SCREENSHOT_SHOTS) {
      expect(shot.fullPage).toBe(false);
    }
  });

  it("captures each shot in zh and en", () => {
    expect(SCREENSHOT_LOCALES).toEqual(["zh", "en"]);
    const expectedFiles = SCREENSHOT_SHOTS.flatMap((shot) =>
      SCREENSHOT_LOCALES.map((locale) => screenshotFileName(shot, locale)),
    );
    expect(expectedFiles).toHaveLength(SCREENSHOT_SHOTS.length * SCREENSHOT_LOCALES.length);
    expect(new Set(expectedFiles).size).toBe(expectedFiles.length);
  });

  it("scrolls admin-users to the users heading", () => {
    const adminUsers = SCREENSHOT_SHOTS.find((shot) => shot.id === "admin-users");
    expect(adminUsers?.scrollToSelector).toBe('[data-screenshot="admin-users"]');
  });
});

describe("screenshotFileName", () => {
  it("returns id-locale.png", () => {
    const shot = SCREENSHOT_SHOTS[0]!;
    expect(screenshotFileName(shot, "zh")).toBe(`${shot.id}-zh.png`);
    expect(screenshotFileName(shot, "en")).toBe(`${shot.id}-en.png`);
  });
});

describe("isLocalScreenshotBaseUrl", () => {
  it("accepts localhost and 127.0.0.1", () => {
    expect(isLocalScreenshotBaseUrl("http://localhost:5173")).toBe(true);
    expect(isLocalScreenshotBaseUrl("https://127.0.0.1:5173")).toBe(true);
    expect(isLocalScreenshotBaseUrl("http://[::1]:5173")).toBe(true);
  });

  it("rejects production hosts", () => {
    expect(isLocalScreenshotBaseUrl("https://monkeymywords.bldhosting.com")).toBe(false);
  });
});

describe("resolveScreenshotBaseUrl", () => {
  it("defaults to local dev URL", () => {
    expect(resolveScreenshotBaseUrl(undefined)).toBe(DEFAULT_SCREENSHOT_BASE_URL);
  });

  it("throws on remote URLs", () => {
    expect(() => resolveScreenshotBaseUrl("https://monkeymywords.bldhosting.com")).toThrow(
      /must be local/,
    );
  });
});

describe("assertScreenshotCatalog", () => {
  it("throws on duplicate ids", () => {
    const duplicate: ScreenshotShot[] = [{ ...SCREENSHOT_SHOTS[0]! }, { ...SCREENSHOT_SHOTS[0]! }];
    expect(() => assertScreenshotCatalog(duplicate)).toThrow(/Duplicate screenshot id/);
  });

  it("throws on unknown theme", () => {
    const badTheme: ScreenshotShot[] = [
      {
        ...SCREENSHOT_SHOTS[0]!,
        theme: "not-a-theme" as ScreenshotShot["theme"],
      },
    ];
    expect(() => assertScreenshotCatalog(badTheme)).toThrow(/Unknown theme/);
  });

  it("throws on empty scrollToSelector", () => {
    const badScroll: ScreenshotShot[] = [
      {
        ...SCREENSHOT_SHOTS[0]!,
        scrollToSelector: "   ",
      },
    ];
    expect(() => assertScreenshotCatalog(badScroll)).toThrow(/scrollToSelector/);
  });
});
