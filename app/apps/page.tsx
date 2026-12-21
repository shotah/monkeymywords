import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { requirePageSession } from "@/lib/page-auth";
import { getServerLocale } from "@/lib/locale-server";
import { t } from "@/lib/i18n";

const APP_CARDS = [
  {
    href: "/apps/flash-cards",
    titleKey: "apps.flashCardsTitle",
    bodyKey: "apps.flashCardsBody",
  },
  {
    href: "/apps/word-match",
    titleKey: "apps.wordMatchTitle",
    bodyKey: "apps.wordMatchBody",
  },
] as const;

export default async function AppsPage() {
  const session = await requirePageSession();
  const locale = await getServerLocale();

  return (
    <AppShell session={session}>
      <h1 className="mb-3 text-2xl font-semibold sm:text-3xl">{t(locale, "apps.title")}</h1>
      <p className="mb-8 text-mmw-muted">{t(locale, "apps.intro")}</p>
      <ul className="grid gap-4 sm:grid-cols-2">
        {APP_CARDS.map((app) => (
          <li
            className="flex flex-col rounded-lg border border-mmw-border bg-mmw-surface p-5"
            key={app.href}
          >
            <h2 className="text-xl font-semibold">{t(locale, app.titleKey)}</h2>
            <p className="mt-2 text-sm text-mmw-muted">{t(locale, app.bodyKey)}</p>
            <p className="mt-3 text-sm font-medium">{t(locale, "apps.deckAnimals")}</p>
            <Link
              className="mt-4 inline-flex w-fit rounded-md bg-mmw-accent px-4 py-2 text-sm font-semibold text-mmw-accent-fg hover:bg-mmw-accent-hover"
              href={app.href}
            >
              {t(locale, "apps.openApp")}
            </Link>
          </li>
        ))}
      </ul>
    </AppShell>
  );
}
