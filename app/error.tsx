"use client";

import Link from "next/link";
import { useLanguage } from "@/components/LanguageProvider";
import { LanguageToggle } from "@/components/LanguageToggle";
import { ThemePicker } from "@/components/ThemePicker";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useLanguage();

  return (
    <div className="min-h-screen bg-mmw-bg text-mmw-fg">
      <header className="border-b border-mmw-border bg-mmw-surface">
        <div className="mx-auto flex w-full min-w-0 max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4">
          <Link className="text-lg font-semibold tracking-tight" href="/">
            {t("common.appName")}
          </Link>
          <nav className="flex min-w-0 flex-wrap items-center gap-2">
            <Link
              className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-mmw-fg/85 hover:bg-mmw-hover"
              href="/"
            >
              {t("common.home")}
            </Link>
            <ThemePicker />
            <LanguageToggle />
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="mx-auto max-w-lg space-y-6 text-center">
          <header className="space-y-2">
            <h1 className="text-3xl font-semibold">{t("common.errorPage.title")}</h1>
            <p className="text-mmw-muted">{t("common.errorPage.message")}</p>
          </header>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              className="rounded-md bg-mmw-accent px-4 py-2 text-sm font-medium text-mmw-accent-fg hover:bg-mmw-accent-hover"
              onClick={() => reset()}
            >
              {t("common.errorPage.tryAgain")}
            </button>
            <Link
              className="rounded-md border border-mmw-border px-4 py-2 text-sm font-medium text-mmw-fg hover:bg-mmw-hover"
              href="/"
            >
              {t("common.errorPage.backHome")}
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
