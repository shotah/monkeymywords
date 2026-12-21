"use client";

import { useLanguage } from "@/components/LanguageProvider";

export function LanguageToggle() {
  const { locale, setLocale, t } = useLanguage();

  return (
    <button
      type="button"
      className="rounded-md border border-mmw-border bg-mmw-surface px-3 py-1.5 text-sm font-medium text-mmw-fg hover:bg-mmw-hover"
      onClick={() => void setLocale(locale === "zh" ? "en" : "zh")}
    >
      {locale === "zh" ? t("common.languageEn") : t("common.languageZh")}
    </button>
  );
}
