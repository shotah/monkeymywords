import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { FlashCardsGame } from "@/components/FlashCardsGame";
import { requirePageSession } from "@/lib/page-auth";
import { getServerLocale } from "@/lib/locale-server";
import { t } from "@/lib/i18n";

export default async function FlashCardsPage() {
  const session = await requirePageSession();
  const locale = await getServerLocale();

  return (
    <AppShell session={session}>
      <p className="mb-4">
        <Link className="text-sm text-mmw-muted underline hover:text-mmw-fg" href="/apps">
          {t(locale, "apps.backToApps")}
        </Link>
      </p>
      <h1 className="mb-6 text-2xl font-semibold sm:text-3xl">
        {t(locale, "apps.flashCardsTitle")}
      </h1>
      <FlashCardsGame />
    </AppShell>
  );
}
