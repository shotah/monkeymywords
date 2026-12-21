import { AppShell } from "@/components/AppShell";
import { TeacherDashboard } from "@/components/TeacherDashboard";
import { requirePageRole } from "@/lib/page-auth";
import { getServerLocale } from "@/lib/locale-server";
import { t } from "@/lib/i18n";

export default async function TeacherPage() {
  const session = await requirePageRole("teacher");
  const locale = await getServerLocale();

  return (
    <AppShell session={session}>
      <h1 className="mb-6 text-3xl font-semibold">{t(locale, "teacher.title")}</h1>
      <TeacherDashboard
        teacher={{
          id: session.userId,
          name: session.name,
          image: session.image,
        }}
      />
    </AppShell>
  );
}
