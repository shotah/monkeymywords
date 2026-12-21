import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { redirectIfSignedIn } from "@/lib/page-auth";
import { getServerLocale } from "@/lib/locale-server";
import { t } from "@/lib/i18n";
import { getServerSession } from "@/lib/session-server";

export default async function Home() {
  await redirectIfSignedIn();
  const locale = await getServerLocale();
  const session = await getServerSession();

  const features = [
    {
      title: t(locale, "home.featureGroupsTitle"),
      body: t(locale, "home.featureGroupsBody"),
    },
    {
      title: t(locale, "home.featureRolesTitle"),
      body: t(locale, "home.featureRolesBody"),
    },
    {
      title: t(locale, "home.featureBilingualTitle"),
      body: t(locale, "home.featureBilingualBody"),
    },
  ];

  return (
    <AppShell session={session}>
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-4">
          <p className="text-sm font-semibold uppercase tracking-wide text-mmw-accent-text">
            {t(locale, "home.eyebrow")}
          </p>
          <h1 className="max-w-2xl text-3xl font-semibold leading-tight sm:text-4xl">
            {t(locale, "home.title")}
          </h1>
          <p className="max-w-2xl text-lg leading-8 text-mmw-fg/90">{t(locale, "home.intro")}</p>
          <Link
            className="inline-flex w-fit rounded-md bg-mmw-accent px-5 py-2.5 text-sm font-semibold text-mmw-accent-fg hover:bg-mmw-accent-hover"
            href="/login"
          >
            {t(locale, "home.ctaLogin")}
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {features.map((feature) => (
            <div
              className="rounded-lg border border-mmw-border bg-mmw-surface p-5"
              key={feature.title}
            >
              <h2 className="font-semibold">{feature.title}</h2>
              <p className="mt-2 text-sm leading-6 text-mmw-muted">{feature.body}</p>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
