import { describe, expect, it } from "vitest";
import { t } from "@/lib/i18n";
import { en, zh } from "@/translations";

const SECTIONS = [
  "common",
  "account",
  "home",
  "login",
  "admin",
  "teacher",
  "student",
  "apps",
] as const;

describe("translations", () => {
  it("en and zh expose the same top-level sections", () => {
    expect(Object.keys(en).sort()).toEqual([...SECTIONS].sort());
    expect(Object.keys(zh).sort()).toEqual(Object.keys(en).sort());
  });

  it("resolves dotted keys for both locales", () => {
    expect(t("en", "home.title")).toBe(en.home.title);
    expect(t("zh", "home.title")).toBe(zh.home.title);
    expect(t("en", "common.themes.ocean")).toBe("Ocean dark");
    expect(t("zh", "admin.banUser")).toBe("封禁");
  });
});
