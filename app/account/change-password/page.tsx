import { AppShell } from "@/components/AppShell";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { requirePageMustChangePassword } from "@/lib/page-auth";
import { getServerLocale } from "@/lib/locale-server";
import { t } from "@/lib/i18n";

export default async function AccountChangePasswordPage() {
  const session = await requirePageMustChangePassword();
  const locale = await getServerLocale();

  return (
    <AppShell session={session}>
      <div className="mx-auto max-w-lg space-y-4">
        <h1 className="text-3xl font-semibold">{t(locale, "account.changePasswordHeading")}</h1>
        <p className="text-sm leading-6 text-mmw-muted">
          {t(locale, "account.passwordChangeRequired")}
        </p>
        <ChangePasswordForm forced role={session.role} />
      </div>
    </AppShell>
  );
}
