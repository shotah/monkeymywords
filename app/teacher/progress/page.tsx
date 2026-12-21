import { AppShell } from "@/components/AppShell";
import { TeacherProgressRollup } from "@/components/TeacherProgress";
import { requirePageRole } from "@/lib/page-auth";
import { getServerLocale } from "@/lib/locale-server";
import { t } from "@/lib/i18n";

export default async function TeacherProgressPage() {
  const session = await requirePageRole("teacher");
  const locale = await getServerLocale();

  return (
    <AppShell session={session}>
      <h1 className="mb-6 text-3xl font-semibold">{t(locale, "teacher.progressTitle")}</h1>
      <TeacherProgressRollup />
    </AppShell>
  );
}
