import type { AppLocale } from "../../lib/locale";
import { type AppTheme, isAppTheme } from "../../lib/themes";

export type ScreenshotRole = "public" | "admin" | "teacher" | "student";

export type ScreenshotLocale = AppLocale;

export type ScreenshotShot = {
  id: string;
  path: string;
  role: ScreenshotRole;
  theme: AppTheme;
  locale: ScreenshotLocale;
  fullPage: boolean;
  waitForSelector?: string;
  scrollToSelector?: string;
};

const SCREENSHOT_ROLES: readonly ScreenshotRole[] = ["public", "admin", "teacher", "student"];

const SCREENSHOT_LOCALES: readonly ScreenshotLocale[] = ["zh", "en"];

const SHOT_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const SCREENSHOT_SHOTS: readonly ScreenshotShot[] = [
  {
    id: "login",
    path: "/login",
    role: "public",
    theme: "dark",
    locale: "zh",
    fullPage: false,
    waitForSelector: 'input[name="email"]',
  },
  {
    id: "admin-users",
    path: "/admin",
    role: "admin",
    theme: "light",
    locale: "zh",
    fullPage: false,
    scrollToSelector: '[data-screenshot="admin-users"]',
  },
  {
    id: "student-progress",
    path: "/progress",
    role: "student",
    theme: "ocean",
    locale: "zh",
    fullPage: false,
  },
  {
    id: "teacher-progress",
    path: "/teacher/progress",
    role: "teacher",
    theme: "warm-dark",
    locale: "zh",
    fullPage: false,
  },
  {
    id: "flash-cards",
    path: "/apps/flash-cards",
    role: "student",
    theme: "high-contrast-light",
    locale: "zh",
    fullPage: false,
  },
  {
    id: "word-match",
    path: "/apps/word-match",
    role: "student",
    theme: "high-contrast-dark",
    locale: "zh",
    fullPage: false,
  },
];

export const DEFAULT_SCREENSHOT_BASE_URL = "http://localhost:5173";
export const DEFAULT_SCREENSHOT_OUT_DIR = "pages/screenshots";
export const DEFAULT_SCREENSHOT_VIEWPORT = {
  width: 390,
  height: 844,
} as const;

export function screenshotFileName(shot: ScreenshotShot): string {
  return `${shot.id}.png`;
}

export function assertScreenshotCatalog(shots: readonly ScreenshotShot[]): void {
  if (shots.length === 0) {
    throw new Error("Screenshot catalog must not be empty.");
  }

  const seenIds = new Set<string>();

  for (const shot of shots) {
    if (!SHOT_ID_PATTERN.test(shot.id)) {
      throw new Error(`Invalid screenshot id "${shot.id}".`);
    }

    if (seenIds.has(shot.id)) {
      throw new Error(`Duplicate screenshot id "${shot.id}".`);
    }
    seenIds.add(shot.id);

    if (!shot.path.startsWith("/")) {
      throw new Error(`Screenshot path for "${shot.id}" must start with "/".`);
    }

    if (!isAppTheme(shot.theme)) {
      throw new Error(`Unknown theme "${String(shot.theme)}" for screenshot "${shot.id}".`);
    }

    if (!SCREENSHOT_ROLES.includes(shot.role)) {
      throw new Error(`Unknown role "${shot.role}" for screenshot "${shot.id}".`);
    }

    if (!SCREENSHOT_LOCALES.includes(shot.locale)) {
      throw new Error(`Unknown locale "${shot.locale}" for screenshot "${shot.id}".`);
    }

    if (shot.scrollToSelector !== undefined) {
      const selector = shot.scrollToSelector.trim();
      if (selector.length === 0) {
        throw new Error(`scrollToSelector for "${shot.id}" must not be empty.`);
      }
    }
  }
}

assertScreenshotCatalog(SCREENSHOT_SHOTS);

const LOCAL_SCREENSHOT_HOSTNAMES = new Set(["localhost", "127.0.0.1", "::1"]);

export function isLocalScreenshotBaseUrl(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return false;
  }

  let hostname = parsed.hostname.toLowerCase();
  if (hostname.startsWith("[") && hostname.endsWith("]")) {
    hostname = hostname.slice(1, -1);
  }
  return LOCAL_SCREENSHOT_HOSTNAMES.has(hostname);
}

export function resolveScreenshotBaseUrl(raw: string | undefined): string {
  const candidate = raw?.trim() || DEFAULT_SCREENSHOT_BASE_URL;
  if (!isLocalScreenshotBaseUrl(candidate)) {
    throw new Error(`Screenshot base URL must be local; got "${candidate}".`);
  }
  return candidate;
}
