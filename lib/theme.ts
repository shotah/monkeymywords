import { DEFAULT_THEME_ID, isAppTheme, type AppTheme } from "@/lib/themes";

export const THEME_COOKIE = "mmw-theme";
export const THEME_STORAGE_KEY = "mmw-theme";

export type { AppTheme } from "@/lib/themes";

export const DEFAULT_THEME: AppTheme = DEFAULT_THEME_ID;

export function parseTheme(value: string | undefined | null): AppTheme | null {
  if (value && isAppTheme(value)) return value;
  return null;
}

export function resolveTheme(value: string | undefined | null): AppTheme {
  return parseTheme(value) ?? DEFAULT_THEME;
}
