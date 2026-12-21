"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { DashboardAppsCard } from "@/components/DashboardAppsCard";
import { useLanguage } from "@/components/LanguageProvider";
import { UserAvatar } from "@/components/UserAvatar";
import { fetchJson } from "@/lib/fetch-json";

type MeResponse = {
  student: { id: string; email: string; name: string; image: string | null };
  groups: { id: string; name: string; keywords: string[] }[];
  categories: { id: string; name: string }[];
};

export function StudentDashboard() {
  const { t } = useLanguage();
  const [data, setData] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const applyMe = useCallback(
    (res: Awaited<ReturnType<typeof fetchJson<MeResponse>>>) => {
      if (res.error) setError(t("common.errorGeneric"));
      else setData(res.data ?? null);
      setLoading(false);
    },
    [t],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    applyMe(await fetchJson<MeResponse>("/api/student/me"));
  }, [applyMe]);

  useEffect(() => {
    let cancelled = false;
    void fetchJson<MeResponse>("/api/student/me").then((res) => {
      if (!cancelled) applyMe(res);
    });
    return () => {
      cancelled = true;
    };
  }, [applyMe]);

  if (loading) {
    return <p className="text-mmw-muted">{t("common.loading")}</p>;
  }

  if (error || !data) {
    return <p className="text-sm text-mmw-danger">{error ?? t("common.errorGeneric")}</p>;
  }

  return (
    <div className="space-y-10">
      <ChangePasswordForm />

      <DashboardAppsCard />

      <section className="rounded-lg border border-mmw-border bg-mmw-surface p-5">
        <h2 className="mb-2 text-lg font-semibold">{t("student.progressHeading")}</h2>
        <p className="mb-4 text-sm text-mmw-muted">{t("student.progressBody")}</p>
        <Link
          className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-mmw-accent px-4 py-2 text-sm font-semibold text-mmw-accent-fg hover:bg-mmw-accent-hover sm:w-fit"
          href="/progress"
        >
          {t("student.progressLink")}
        </Link>
      </section>

      <section className="rounded-lg border border-mmw-border bg-mmw-surface p-5 text-sm">
        <h2 className="mb-3 text-lg font-semibold">{t("student.profileHeading")}</h2>
        <div className="flex flex-wrap items-center gap-3">
          <UserAvatar
            user={{
              id: data.student.id,
              name: data.student.name,
              image: data.student.image,
            }}
          />
          <p className="min-w-0 break-words">
            <span className="font-medium">{data.student.name}</span>
            <span className="break-all text-mmw-muted"> — {data.student.email}</span>
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t("student.groupsHeading")}</h2>
        {data.groups.length === 0 ? (
          <p className="text-sm text-mmw-muted">{t("common.noData")}</p>
        ) : (
          <ul className="space-y-3">
            {data.groups.map((g) => (
              <li
                className="rounded-lg border border-mmw-border bg-mmw-surface p-4 text-sm"
                key={g.id}
              >
                <p className="break-words font-semibold">{g.name}</p>
                <p className="mt-1 break-words text-mmw-muted">
                  {t("common.keywords")}: {g.keywords.join(", ") || "—"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t("student.categoriesHeading")}</h2>
        {data.categories.length === 0 ? (
          <p className="text-sm text-mmw-muted">{t("common.noData")}</p>
        ) : (
          <ul className="divide-y divide-mmw-border rounded-lg border border-mmw-border bg-mmw-surface text-sm">
            {data.categories.map((c) => (
              <li className="px-4 py-3" key={c.id}>
                {c.name}
              </li>
            ))}
          </ul>
        )}
      </section>

      <button
        className="text-sm font-medium text-mmw-accent-text hover:underline"
        onClick={() => void load()}
        type="button"
      >
        {t("common.refresh")}
      </button>
    </div>
  );
}
