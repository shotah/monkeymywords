import Link from "next/link";
import { LanguageToggle } from "@/components/LanguageToggle";
import { ThemePicker } from "@/components/ThemePicker";
import { SignOutButton } from "@/components/SignOutButton";
import { getServerLocale } from "@/lib/locale-server";
import { t } from "@/lib/i18n";
import { dashboardPathForRole } from "@/lib/paths";
import type { ServerSession } from "@/lib/session-server";

export async function AppShell({
  children,
  session,
}: {
  children: React.ReactNode;
  session?: ServerSession | null;
}) {
  const locale = await getServerLocale();

  return (
    <div className="min-h-screen bg-mmw-bg text-mmw-fg">
      <header className="border-b border-mmw-border bg-mmw-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <Link className="text-lg font-semibold tracking-tight" href="/">
            {t(locale, "common.appName")}
          </Link>
          <nav className="flex flex-wrap items-center gap-2">
            <Link
              className="rounded-md px-3 py-1.5 text-sm font-medium text-mmw-fg/85 hover:bg-mmw-hover"
              href="/"
            >
              {t(locale, "common.home")}
            </Link>
            {session ? (
              <>
                {session.mustChangePassword ? null : (
                  <>
                    <Link
                      className="rounded-md px-3 py-1.5 text-sm font-medium text-mmw-fg/85 hover:bg-mmw-hover"
                      href={dashboardPathForRole(session.role)}
                    >
                      {t(locale, "common.dashboard")}
                    </Link>
                    <Link
                      className="rounded-md px-3 py-1.5 text-sm font-medium text-mmw-fg/85 hover:bg-mmw-hover"
                      href="/apps"
                    >
                      {t(locale, "apps.nav")}
                    </Link>
                  </>
                )}
                <span className="hidden text-sm text-mmw-muted sm:inline">
                  {t(locale, "common.signedInAs")} {session.name}
                </span>
                <SignOutButton />
              </>
            ) : (
              <Link
                className="rounded-md bg-orange-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-orange-700"
                href="/login"
              >
                {t(locale, "common.login")}
              </Link>
            )}
            <ThemePicker />
            <LanguageToggle />
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
    </div>
  );
}
