import { AppShell } from "@/components/AppShell";
import { LoginForm } from "@/components/LoginForm";
import { redirectIfSignedIn } from "@/lib/page-auth";
import { getServerLocale } from "@/lib/locale-server";
import { t } from "@/lib/i18n";
import { getServerSession } from "@/lib/session-server";

export default async function LoginPage() {
  await redirectIfSignedIn();
  const locale = await getServerLocale();
  const session = await getServerSession();

  return (
    <AppShell session={session}>
      <div className="mx-auto max-w-lg space-y-6">
        <header className="space-y-2 text-center">
          <h1 className="text-3xl font-semibold">{t(locale, "login.title")}</h1>
          <p className="text-mmw-muted">{t(locale, "login.subtitle")}</p>
        </header>
        <LoginForm />
      </div>
    </AppShell>
  );
}
