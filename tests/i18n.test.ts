import { describe, expect, it } from "vitest";
import { t } from "@/lib/i18n";
import { en, zh } from "@/translations";

/** Collect dotted paths for every string leaf in a nested message object. */
function flattenTranslationKeys(root: unknown, prefix = ""): string[] {
  const keys: string[] = [];
  if (root && typeof root === "object" && !Array.isArray(root)) {
    for (const [segment, value] of Object.entries(root)) {
      const path = prefix ? `${prefix}.${segment}` : segment;
      if (typeof value === "string") {
        keys.push(path);
      } else if (value && typeof value === "object" && !Array.isArray(value)) {
        keys.push(...flattenTranslationKeys(value, path));
      }
    }
  }
  return keys;
}

const SECTIONS = [
  "common",
  "account",
  "home",
  "login",
  "admin",
  "teacher",
  "student",
  "apps",
  "progress",
] as const;

describe("translations", () => {
  it("en and zh expose the same top-level sections", () => {
    expect(Object.keys(en).sort()).toEqual([...SECTIONS].sort());
    expect(Object.keys(zh).sort()).toEqual(Object.keys(en).sort());
  });

  it("en and zh expose the same dotted translation keys", () => {
    const enKeys = flattenTranslationKeys(en).sort();
    const zhKeys = flattenTranslationKeys(zh).sort();
    expect(zhKeys).toEqual(enKeys);
  });

  it("resolves dotted keys for both locales", () => {
    expect(t("en", "home.title")).toBe(en.home.title);
    expect(t("zh", "home.title")).toBe(zh.home.title);
    expect(t("en", "common.themes.ocean")).toBe("Ocean dark");
    expect(t("zh", "admin.banUser")).toBe("封禁");
  });
});
