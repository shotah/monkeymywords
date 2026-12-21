import Link from "next/link";
import { LanguageToggle } from "@/components/LanguageToggle";
import { ThemePicker } from "@/components/ThemePicker";
import { SignOutButton } from "@/components/SignOutButton";
import { UserAvatar } from "@/components/UserAvatar";
import { getServerLocale } from "@/lib/locale-server";
import { t } from "@/lib/i18n";
import { ACCOUNT_CHANGE_PASSWORD_PATH, dashboardPathForRole } from "@/lib/paths";
import type { ServerSession } from "@/lib/session-server";

export async function AppShell({
  children,
  session,
}: {
  children: React.ReactNode;
  session?: ServerSession | null;
}) {
  const locale = await getServerLocale();
  const homeHref = session?.mustChangePassword ? ACCOUNT_CHANGE_PASSWORD_PATH : "/";

  return (
    <div className="min-h-screen bg-mmw-bg text-mmw-fg">
      <header className="border-b border-mmw-border bg-mmw-surface">
        <div className="mx-auto flex w-full min-w-0 max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4">
          <Link className="text-lg font-semibold tracking-tight" href={homeHref}>
            {t(locale, "common.appName")}
          </Link>
          <nav className="flex min-w-0 flex-wrap items-center gap-2">
            <Link
              className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-mmw-fg/85 hover:bg-mmw-hover"
              href={homeHref}
            >
              {t(locale, "common.home")}
            </Link>
            {session ? (
              <>
                {session.mustChangePassword ? null : (
                  <>
                    <Link
                      className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-mmw-fg/85 hover:bg-mmw-hover"
                      href={dashboardPathForRole(session.role)}
                    >
                      {t(locale, "common.dashboard")}
                    </Link>
                    <Link
                      className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-mmw-fg/85 hover:bg-mmw-hover"
                      href="/apps"
                    >
                      {t(locale, "apps.nav")}
                    </Link>
                    <Link
                      className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-mmw-fg/85 hover:bg-mmw-hover"
                      href="/progress"
                    >
                      {t(locale, "common.progress")}
                    </Link>
                  </>
                )}
                <span className="hidden items-center gap-2 text-sm text-mmw-muted sm:inline-flex">
                  <UserAvatar
                    size="sm"
                    user={{
                      id: session.userId,
                      name: session.name,
                      image: session.image,
                    }}
                  />
                  <span>
                    {t(locale, "common.signedInAs")} {session.name}
                  </span>
                </span>
                <SignOutButton />
              </>
            ) : (
              <Link
                className="inline-flex min-h-11 items-center rounded-md bg-mmw-accent px-3 text-sm font-medium text-mmw-accent-fg hover:bg-mmw-accent-hover"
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
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
