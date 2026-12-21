"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { AppTheme } from "@/lib/theme";
import { THEME_STORAGE_KEY } from "@/lib/theme";
import { applyThemeToDocument } from "@/lib/themes";

type ThemeContextValue = {
  theme: AppTheme;
  setTheme: (theme: AppTheme) => Promise<void>;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({
  initialTheme,
  children,
}: {
  initialTheme: AppTheme;
  children: ReactNode;
}) {
  const router = useRouter();
  const [theme, setThemeState] = useState<AppTheme>(initialTheme);

  const setTheme = useCallback(
    async (next: AppTheme) => {
      if (next === theme) return;
      const res = await fetch("/api/theme", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: next }),
      });
      if (!res.ok) return;
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        /* storage may be unavailable */
      }
      applyThemeToDocument(next);
      setThemeState(next);
      router.refresh();
    },
    [theme, router],
  );

  const value = useMemo<ThemeContextValue>(() => ({ theme, setTheme }), [theme, setTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
