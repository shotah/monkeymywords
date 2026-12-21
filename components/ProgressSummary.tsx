"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { fetchJson } from "@/lib/fetch-json";
import type { AppLocale } from "@/lib/locale";
import type { ProgressSummary as ProgressSummaryData } from "@/lib/progress";
import type { AppRole } from "@/lib/roles";
import { ANIMALS_DECK, getStarterDeck } from "@/lib/vocab";

const ROLE_KEYS: Record<AppRole, string> = {
  admin: "common.roleAdmin",
  teacher: "common.roleTeacher",
  student: "common.roleStudent",
};

function lessonLabel(lessonId: string, t: (key: string) => string): string {
  const deck = getStarterDeck(lessonId);
  if (deck?.id === ANIMALS_DECK.id) {
    return t("apps.deckAnimals");
  }
  return lessonId;
}

function gameLabel(gameId: string, t: (key: string) => string): string {
  if (gameId === "flash-cards") return t("apps.flashCardsTitle");
  if (gameId === "word-match") return t("apps.wordMatchTitle");
  return gameId;
}

function directionLabel(direction: string, t: (key: string) => string): string {
  if (direction === "zh-to-en") return t("apps.zhToEn");
  if (direction === "en-to-zh") return t("apps.enToZh");
  return direction;
}

function wordLabel(wordId: string): string {
  const word = ANIMALS_DECK.words.find((entry) => entry.id === wordId);
  if (!word) return wordId;
  return `${word.zh} / ${word.en}`;
}

function formatFinishedAt(unixSeconds: number, locale: AppLocale): string {
  return new Date(unixSeconds * 1000).toLocaleString(locale === "zh" ? "zh-CN" : "en-US");
}

function isProgressSummary(value: unknown): value is ProgressSummaryData {
  if (!value || typeof value !== "object") return false;
  const record = value as { user?: unknown; lessons?: unknown };
  if (!record.user || typeof record.user !== "object") return false;
  const user = record.user as { id?: unknown; name?: unknown; role?: unknown };
  return (
    typeof user.id === "string" &&
    typeof user.name === "string" &&
    typeof user.role === "string" &&
    Array.isArray(record.lessons)
  );
}

export function ProgressSummary({ endpoint, ownView }: { endpoint: string; ownView: boolean }) {
  const { locale, t } = useLanguage();
  const [summary, setSummary] = useState<ProgressSummaryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    void fetchJson<ProgressSummaryData>(endpoint).then((res) => {
      if (cancelled) return;
      if (res.status === 403) {
        setSummary(null);
        setMessage(t("progress.forbidden"));
        setLoading(false);
        return;
      }
      if (res.status === 404) {
        setSummary(null);
        setMessage(t("progress.notFound"));
        setLoading(false);
        return;
      }
      if (res.error || res.status !== 200 || !isProgressSummary(res.data)) {
        setSummary(null);
        setMessage(t("common.errorGeneric"));
        setLoading(false);
        return;
      }
      setMessage(null);
      setSummary(res.data);
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [endpoint, t]);

  if (loading) {
    return <p className="text-mmw-muted">{t("common.loading")}</p>;
  }

  if (message || !summary) {
    return <p className="text-sm text-mmw-danger">{message ?? t("common.errorGeneric")}</p>;
  }

  const roleKey = ROLE_KEYS[summary.user.role as AppRole];

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-mmw-border bg-mmw-surface p-4 text-sm sm:p-5">
        <p className="min-w-0 break-words">
          <span className="font-medium">{summary.user.name}</span>
          <span className="text-mmw-muted"> — {roleKey ? t(roleKey) : summary.user.role}</span>
        </p>
      </section>

      {summary.lessons.length === 0 ? (
        <p className="text-mmw-muted">{ownView ? t("progress.empty") : t("common.noData")}</p>
      ) : (
        <ul className="space-y-4">
          {summary.lessons.map((lesson) => (
            <li
              className="rounded-lg border border-mmw-border bg-mmw-surface p-4 sm:p-5"
              key={`${lesson.lessonId}:${lesson.gameId}:${lesson.direction}`}
            >
              <h2 className="break-words text-lg font-semibold">
                {lessonLabel(lesson.lessonId, t)} · {gameLabel(lesson.gameId, t)}
              </h2>
              <p className="mt-1 text-sm text-mmw-muted">{directionLabel(lesson.direction, t)}</p>
              <dl className="mt-4 grid min-w-0 gap-3 text-sm sm:grid-cols-2">
                <div className="min-w-0">
                  <dt className="text-mmw-muted">{t("progress.attempts")}</dt>
                  <dd className="font-medium">{lesson.attemptCount}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-mmw-muted">{t("progress.passes")}</dt>
                  <dd className="font-medium">{lesson.passCount}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-mmw-muted">{t("progress.attemptsBeforeFirstPass")}</dt>
                  <dd className="font-medium">
                    {lesson.attemptsBeforeFirstPass === null
                      ? t("progress.noFirstPass")
                      : lesson.attemptsBeforeFirstPass}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-mmw-muted">{t("progress.latestScore")}</dt>
                  <dd className="font-medium">
                    {lesson.latestScore.correct} / {lesson.latestScore.total}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-mmw-muted">{t("progress.latestResult")}</dt>
                  <dd className="font-medium">
                    {lesson.latestPassed ? t("progress.passed") : t("progress.notPassed")}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-mmw-muted">{t("progress.lastPracticed")}</dt>
                  <dd className="break-words font-medium">
                    {formatFinishedAt(lesson.lastFinishedAt, locale)}
                  </dd>
                </div>
              </dl>
              <div className="mt-4">
                <h3 className="text-sm font-semibold">{t("progress.missedWords")}</h3>
                {lesson.missedWords.length === 0 ? (
                  <p className="mt-2 text-sm text-mmw-muted">{t("progress.noMissedWords")}</p>
                ) : (
                  <ul className="mt-2 divide-y divide-mmw-border rounded-lg border border-mmw-border text-sm">
                    {lesson.missedWords.map((missed) => (
                      <li
                        className="flex min-w-0 flex-wrap items-center justify-between gap-3 px-4 py-2"
                        key={missed.wordId}
                      >
                        <span className="min-w-0 break-words">{wordLabel(missed.wordId)}</span>
                        <span className="shrink-0 text-mmw-muted">
                          {t("progress.missCount")}: {missed.missCount}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
