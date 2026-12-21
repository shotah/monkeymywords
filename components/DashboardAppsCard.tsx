"use client";

import Link from "next/link";
import { useLanguage } from "@/components/LanguageProvider";

const games = [
  { href: "/apps/flash-cards", titleKey: "apps.flashCardsTitle" },
  { href: "/apps/word-match", titleKey: "apps.wordMatchTitle" },
] as const;

export function DashboardAppsCard() {
  const { t } = useLanguage();

  return (
    <section className="rounded-lg border border-mmw-border bg-mmw-surface p-5">
      <h2 className="mb-2 text-lg font-semibold">{t("apps.dashboardHeading")}</h2>
      <p className="mb-4 text-sm text-mmw-muted">{t("apps.dashboardBody")}</p>
      <div className="flex flex-col gap-3">
        <Link
          className="inline-flex w-fit rounded-md bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
          href="/apps"
        >
          {t("apps.openApp")}
        </Link>
        <ul className="divide-y divide-mmw-border rounded-lg border border-mmw-border text-sm">
          {games.map((game) => (
            <li
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              key={game.href}
            >
              <span className="font-medium">{t(game.titleKey)}</span>
              <Link
                className="text-sm font-medium text-orange-700 hover:underline"
                href={game.href}
              >
                {t("apps.openApp")}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
