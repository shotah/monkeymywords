"use client";

import { useLanguage } from "@/components/LanguageProvider";

export function GeneratedPasswordNotice({ password }: { password: string }) {
  const { t } = useLanguage();

  return (
    <div
      className="rounded-md border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-950 dark:border-green-800 dark:bg-green-950 dark:text-green-100"
      role="status"
    >
      <p className="font-medium">{t("account.generatedPasswordTitle")}</p>
      <p className="mt-1 text-mmw-muted dark:text-green-200/90">
        {t("account.generatedPasswordHint")}
      </p>
      <code className="mt-3 block select-all break-all rounded border border-green-200 bg-white px-3 py-2 font-mono text-base dark:border-green-800 dark:bg-green-900/40">
        {password}
      </code>
    </div>
  );
}
