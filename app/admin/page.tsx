import { AppShell } from "@/components/AppShell";
import { AdminDashboard } from "@/components/AdminDashboard";
import { requirePageRole } from "@/lib/page-auth";
import { getServerLocale } from "@/lib/locale-server";
import { t } from "@/lib/i18n";

export default async function AdminPage() {
  const session = await requirePageRole("admin");
  const locale = await getServerLocale();

  return (
    <AppShell session={session}>
      <h1 className="mb-6 text-3xl font-semibold">{t(locale, "admin.title")}</h1>
      <AdminDashboard currentUserId={session.userId} />
    </AppShell>
  );
}
