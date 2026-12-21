import { AppShell } from "@/components/AppShell";
import { StudentDashboard } from "@/components/StudentDashboard";
import { requirePageRole } from "@/lib/page-auth";
import { getServerLocale } from "@/lib/locale-server";
import { t } from "@/lib/i18n";

export default async function StudentPage() {
  const session = await requirePageRole("student");
  const locale = await getServerLocale();

  return (
    <AppShell session={session}>
      <h1 className="mb-6 text-3xl font-semibold">{t(locale, "student.title")}</h1>
      <StudentDashboard />
    </AppShell>
  );
}
