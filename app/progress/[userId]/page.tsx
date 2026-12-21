import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { ProgressSummary } from "@/components/ProgressSummary";
import { requirePageSession } from "@/lib/page-auth";
import { getServerLocale } from "@/lib/locale-server";
import { t } from "@/lib/i18n";

export default async function UserProgressPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const session = await requirePageSession();
  const locale = await getServerLocale();
  const { userId } = await params;

  if (userId === session.userId) {
    redirect("/progress");
  }

  return (
    <AppShell session={session}>
      <h1 className="mb-3 text-3xl font-semibold">{t(locale, "progress.titleOther")}</h1>
      <p className="mb-8 text-mmw-muted">{t(locale, "progress.intro")}</p>
      <ProgressSummary
        endpoint={`/api/progress/users/${encodeURIComponent(userId)}`}
        key={userId}
        ownView={false}
      />
    </AppShell>
  );
}
