export type ThemeScheme = "light" | "dark";

export type ThemeDefinition = {
  id: string;
  nameKey: string;
  background: string;
  foreground: string;
  accent: string;
  accentForeground: string;
  accentHover: string;
  scheme: ThemeScheme;
};

export const THEMES = [
  {
    id: "light",
    nameKey: "common.themes.light",
    background: "#f8fafc",
    foreground: "#0f172a",
    accent: "#c2410c",
    accentForeground: "#ffffff",
    accentHover: "#9a3412",
    scheme: "light",
  },
  {
    id: "dark",
    nameKey: "common.themes.dark",
    background: "#020617",
    foreground: "#f8fafc",
    accent: "#c2410c",
    accentForeground: "#ffffff",
    accentHover: "#9a3412",
    scheme: "dark",
  },
  {
    id: "warm-dark",
    nameKey: "common.themes.warmDark",
    background: "#1a120b",
    foreground: "#f3e8d8",
    accent: "#c026d3",
    accentForeground: "#ffffff",
    accentHover: "#a21caf",
    scheme: "dark",
  },
  {
    id: "high-contrast-light",
    nameKey: "common.themes.highContrastLight",
    background: "#ffffff",
    foreground: "#000000",
    accent: "#000000",
    accentForeground: "#ffffff",
    accentHover: "#262626",
    scheme: "light",
  },
  {
    id: "high-contrast-dark",
    nameKey: "common.themes.highContrastDark",
    background: "#000000",
    foreground: "#ffffff",
    accent: "#ffffff",
    accentForeground: "#000000",
    accentHover: "#e5e5e5",
    scheme: "dark",
  },
  {
    id: "ocean",
    nameKey: "common.themes.ocean",
    background: "#082f49",
    foreground: "#e0f2fe",
    accent: "#06b6d4",
    accentForeground: "#082f49",
    accentHover: "#22d3ee",
    scheme: "dark",
  },
] as const satisfies readonly ThemeDefinition[];

export type AppTheme = (typeof THEMES)[number]["id"];

export const THEME_IDS: readonly AppTheme[] = THEMES.map((theme) => theme.id);

const themesById = Object.fromEntries(THEMES.map((theme) => [theme.id, theme])) as Record<
  AppTheme,
  ThemeDefinition
>;

export const DEFAULT_THEME_ID: AppTheme = "dark";

export function isAppTheme(value: string): value is AppTheme {
  return Object.hasOwn(themesById, value);
}

export function getThemeDefinition(themeId: AppTheme): ThemeDefinition {
  return themesById[themeId];
}

export type ThemeDocumentStyle = {
  className?: string;
  style: Record<string, string>;
};

/** Server and client: CSS vars, color-scheme, and `.dark` for Tailwind `dark:` variants. */
export function themeDocumentStyle(themeId: AppTheme): ThemeDocumentStyle {
  const theme = getThemeDefinition(themeId);
  return {
    className: theme.scheme === "dark" ? "dark" : undefined,
    style: {
      "--theme-bg": theme.background,
      "--theme-fg": theme.foreground,
      "--theme-accent": theme.accent,
      "--theme-accent-fg": theme.accentForeground,
      "--theme-accent-hover": theme.accentHover,
      colorScheme: theme.scheme,
    },
  };
}

/** Apply theme colors on the document root after a client-side theme change. */
export function applyThemeToDocument(themeId: AppTheme): void {
  if (typeof document === "undefined") return;
  const { className, style } = themeDocumentStyle(themeId);
  const root = document.documentElement;
  for (const [key, value] of Object.entries(style)) {
    if (key === "colorScheme") {
      root.style.colorScheme = value;
    } else {
      root.style.setProperty(key, value);
    }
  }
  root.classList.toggle("dark", className === "dark");
}
