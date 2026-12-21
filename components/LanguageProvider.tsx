"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { AppLocale } from "@/lib/locale";
import { getMessages, t as translate, type Messages } from "@/lib/i18n";

type LanguageContextValue = {
  locale: AppLocale;
  setLocale: (locale: AppLocale) => Promise<void>;
  messages: Messages;
  t: (key: string) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({
  initialLocale,
  children,
}: {
  initialLocale: AppLocale;
  children: ReactNode;
}) {
  const router = useRouter();
  const [locale, setLocaleState] = useState<AppLocale>(initialLocale);

  const setLocale = useCallback(
    async (next: AppLocale) => {
      if (next === locale) return;
      const res = await fetch("/api/locale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: next }),
      });
      if (!res.ok) return;
      setLocaleState(next);
      router.refresh();
    },
    [locale, router],
  );

  const value = useMemo<LanguageContextValue>(() => {
    const messages = getMessages(locale);
    return {
      locale,
      setLocale,
      messages,
      t: (key: string) => translate(locale, key),
    };
  }, [locale, setLocale]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider");
  return ctx;
}
