import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { redirectIfMustChangePassword } from "@/lib/page-auth";
import { getServerLocale } from "@/lib/locale-server";
import { t } from "@/lib/i18n";
import { getServerSession } from "@/lib/session-server";

export default async function NotFound() {
  await redirectIfMustChangePassword();
  const locale = await getServerLocale();
  const session = await getServerSession();

  return (
    <AppShell session={session}>
      <div className="mx-auto max-w-lg space-y-6 text-center">
        <header className="space-y-2">
          <h1 className="text-3xl font-semibold">{t(locale, "common.notFound.title")}</h1>
          <p className="text-mmw-muted">{t(locale, "common.notFound.message")}</p>
        </header>
        <Link
          className="inline-block rounded-md bg-mmw-accent px-4 py-2 text-sm font-medium text-mmw-accent-fg hover:bg-mmw-accent-hover"
          href="/"
        >
          {t(locale, "common.notFound.backHome")}
        </Link>
      </div>
    </AppShell>
  );
}
