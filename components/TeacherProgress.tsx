"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { UserAvatar } from "@/components/UserAvatar";
import { fetchJson } from "@/lib/fetch-json";
import type { AppLocale } from "@/lib/locale";
import type { TeacherGroupProgress, TeacherProgressRollup } from "@/lib/progress";
import type { AppRole } from "@/lib/roles";

function formatFinishedAt(ts: number | null, locale: AppLocale, empty: string): string {
  if (ts == null) return empty;
  return new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : "en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(ts * 1000));
}

function roleLabel(role: AppRole | null, t: (key: string) => string): string {
  if (role === "admin") return t("common.roleAdmin");
  if (role === "teacher") return t("common.roleTeacher");
  if (role === "student") return t("common.roleStudent");
  return t("common.role");
}

function latestResultLabel(latestPassed: boolean | null, t: (key: string) => string): string {
  if (latestPassed == null) return t("teacher.noAttempts");
  return latestPassed ? t("teacher.passed") : t("teacher.notPassed");
}

export function TeacherProgressRollup() {
  const { t, locale } = useLanguage();
  const [data, setData] = useState<TeacherProgressRollup | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const applyRollup = useCallback(
    (res: Awaited<ReturnType<typeof fetchJson<TeacherProgressRollup>>>) => {
      if (res.error) setError(t("common.errorGeneric"));
      else setData(res.data ?? { groups: [] });
      setLoading(false);
    },
    [t],
  );

  useEffect(() => {
    let cancelled = false;
    void fetchJson<TeacherProgressRollup>("/api/teacher/progress").then((res) => {
      if (!cancelled) applyRollup(res);
    });
    return () => {
      cancelled = true;
    };
  }, [applyRollup]);

  if (loading) {
    return <p className="text-mmw-muted">{t("common.loading")}</p>;
  }

  if (error || !data) {
    return <p className="text-sm text-mmw-danger">{error ?? t("common.errorGeneric")}</p>;
  }

  return (
    <div className="space-y-6">
      <p>
        <Link className="text-sm font-medium text-mmw-accent-text hover:underline" href="/teacher">
          {t("teacher.backToDashboard")}
        </Link>
      </p>
      <p className="text-sm text-mmw-muted">{t("teacher.progressIntro")}</p>
      {data.groups.length === 0 ? (
        <p className="text-sm text-mmw-muted">{t("common.noData")}</p>
      ) : (
        <ul className="space-y-3">
          {data.groups.map((group) => (
            <li
              className="rounded-lg border border-mmw-border bg-mmw-surface p-4 text-sm"
              key={group.id}
            >
              <p className="font-semibold">{group.name}</p>
              <p className="mt-1 text-mmw-muted">
                {t("teacher.learnerCount")}: {group.learnerCount}
              </p>
              <p className="mt-1 break-words text-mmw-muted">
                {t("teacher.lastActivity")}:{" "}
                {formatFinishedAt(group.lastFinishedAt, locale, t("teacher.noActivity"))}
              </p>
              <p className="mt-3">
                <Link
                  className="text-sm font-medium text-mmw-accent-text hover:underline"
                  href={`/teacher/groups/${group.id}/progress`}
                >
                  {t("teacher.openGroup")}
                </Link>
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function TeacherGroupProgressView({ groupId }: { groupId: string }) {
  const { t, locale } = useLanguage();
  const [data, setData] = useState<TeacherGroupProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const applyGroup = useCallback(
    (res: Awaited<ReturnType<typeof fetchJson<TeacherGroupProgress>>>) => {
      if (res.error) setError(t("common.errorGeneric"));
      else setData(res.data ?? null);
      setLoading(false);
    },
    [t],
  );

  useEffect(() => {
    let cancelled = false;
    void fetchJson<TeacherGroupProgress>(
      `/api/teacher/groups/${encodeURIComponent(groupId)}/progress`,
    ).then((res) => {
      if (!cancelled) applyGroup(res);
    });
    return () => {
      cancelled = true;
    };
  }, [applyGroup, groupId]);

  if (loading) {
    return <p className="text-mmw-muted">{t("common.loading")}</p>;
  }

  if (error || !data) {
    return <p className="text-sm text-mmw-danger">{error ?? t("common.errorGeneric")}</p>;
  }

  return (
    <div className="space-y-6">
      <p>
        <Link
          className="text-sm font-medium text-mmw-accent-text hover:underline"
          href="/teacher/progress"
        >
          {t("teacher.backToGroupProgress")}
        </Link>
      </p>
      <h2 className="text-xl font-semibold">{data.group.name}</h2>
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">{t("teacher.groupLearnersTitle")}</h3>
        {data.learners.length === 0 ? (
          <p className="text-sm text-mmw-muted">{t("common.noData")}</p>
        ) : (
          <ul className="space-y-3">
            {data.learners.map((learner) => (
              <li
                className="rounded-lg border border-mmw-border bg-mmw-surface p-4 text-sm"
                key={learner.id}
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <UserAvatar
                    user={{
                      id: learner.id,
                      name: learner.name,
                      image: learner.image,
                    }}
                  />
                  <span className="min-w-0 break-words">
                    {learner.name}{" "}
                    <span className="break-all text-mmw-muted">({learner.email})</span>
                  </span>
                  <span className="text-mmw-muted">{roleLabel(learner.role, t)}</span>
                </div>
                <p className="mt-2 break-words text-mmw-muted">
                  {t("teacher.attempts")}: {learner.attemptCount}
                </p>
                <p className="mt-1 break-words text-mmw-muted">
                  {t("teacher.lastActivity")}:{" "}
                  {formatFinishedAt(learner.lastFinishedAt, locale, t("teacher.noActivity"))}
                </p>
                <p className="mt-1 text-mmw-muted">
                  {t("teacher.latestResult")}: {latestResultLabel(learner.latestPassed, t)}
                </p>
                <p className="mt-3">
                  <Link
                    className="text-sm font-medium text-mmw-accent-text hover:underline"
                    href={`/progress/${learner.id}`}
                  >
                    {t("teacher.viewLearnerProgress")}
                  </Link>
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
