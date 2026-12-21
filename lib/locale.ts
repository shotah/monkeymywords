export const LOCALE_COOKIE = "mmw-locale";

export type AppLocale = "zh" | "en";

export const DEFAULT_LOCALE: AppLocale = "zh";

export function parseLocale(value: string | undefined | null): AppLocale | null {
  if (value === "zh" || value === "en") return value;
  return null;
}

export function htmlLang(locale: AppLocale): string {
  return locale === "zh" ? "zh-Hans" : "en";
}
