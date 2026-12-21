import { AppShell } from "@/components/AppShell";
import { ProgressSummary } from "@/components/ProgressSummary";
import { requirePageSession } from "@/lib/page-auth";
import { getServerLocale } from "@/lib/locale-server";
import { t } from "@/lib/i18n";

export default async function ProgressPage() {
  const session = await requirePageSession();
  const locale = await getServerLocale();

  return (
    <AppShell session={session}>
      <h1 className="mb-3 text-3xl font-semibold">{t(locale, "progress.title")}</h1>
      <p className="mb-8 text-mmw-muted">{t(locale, "progress.intro")}</p>
      <ProgressSummary endpoint="/api/progress/me" key="/api/progress/me" ownView />
    </AppShell>
  );
}
