import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { TeacherGroupProgressView } from "@/components/TeacherProgress";
import { teacherOwnsGroup } from "@/lib/access";
import { requirePageRole } from "@/lib/page-auth";
import { getServerLocale } from "@/lib/locale-server";
import { t } from "@/lib/i18n";

export default async function TeacherGroupProgressPage({
  params,
}: {
  params: Promise<{ groupId: string }>;
}) {
  const session = await requirePageRole("teacher");
  const { groupId } = await params;
  if (!(await teacherOwnsGroup(session.userId, groupId))) {
    redirect("/teacher");
  }
  const locale = await getServerLocale();

  return (
    <AppShell session={session}>
      <h1 className="mb-6 text-3xl font-semibold">{t(locale, "teacher.progressTitle")}</h1>
      <TeacherGroupProgressView groupId={groupId} />
    </AppShell>
  );
}
