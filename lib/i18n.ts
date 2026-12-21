import { en, zh } from "@/translations";
import type { AppLocale } from "@/lib/locale";

export type Messages = typeof en;

const catalogs: Record<AppLocale, Messages> = { en, zh };

export function getMessages(locale: AppLocale): Messages {
  return catalogs[locale];
}

function resolvePath(root: unknown, key: string): unknown {
  const parts = key.split(".");
  let value: unknown = root;
  for (const part of parts) {
    if (value && typeof value === "object" && !Array.isArray(value) && part in value) {
      value = (value as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return value;
}

/** Look up a dotted translation key (e.g. `home.title`). */
export function t(locale: AppLocale, key: string): string {
  const value = resolvePath(catalogs[locale], key);
  return typeof value === "string" ? value : key;
}
