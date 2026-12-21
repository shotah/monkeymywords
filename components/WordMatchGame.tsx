"use client";

import { useRef, useState } from "react";
import { PracticeDirectionToggle } from "@/components/PracticeDirectionToggle";
import { useLanguage } from "@/components/LanguageProvider";
import { fetchJson } from "@/lib/fetch-json";
import { buildMatchRound, type MatchQuestion, type PracticeDirection } from "@/lib/games";
import { ANIMALS_DECK } from "@/lib/vocab";

type WordResult = { wordId: string; correct: boolean };
type SaveStatus = "idle" | "saving" | "saved" | "error";

/** Keep first-render order stable for SSR; Fisher–Yates with j === i. */
function keepOrder(): number {
  return 0.999999;
}

function startRound(direction: PracticeDirection, random?: () => number): MatchQuestion[] {
  return buildMatchRound(ANIMALS_DECK, direction, random);
}

function unixSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

export function WordMatchGame() {
  const { t } = useLanguage();
  const [direction, setDirection] = useState<PracticeDirection>("zh-to-en");
  const [questions, setQuestions] = useState<MatchQuestion[]>(() =>
    startRound("zh-to-en", keepOrder),
  );
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [results, setResults] = useState<WordResult[]>([]);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const startedAtRef = useRef(unixSeconds());
  const postedRef = useRef(false);
  const roundIdRef = useRef(0);

  const question = questions[index];
  const total = questions.length;
  const isLast = index === total - 1;

  function resetRound(nextDirection: PracticeDirection) {
    roundIdRef.current += 1;
    postedRef.current = false;
    startedAtRef.current = unixSeconds();
    setQuestions(startRound(nextDirection));
    setIndex(0);
    setPicked(null);
    setScore(0);
    setAnswered(0);
    setResults([]);
    setSaveStatus("idle");
  }

  function handleDirection(next: PracticeDirection) {
    setDirection(next);
    resetRound(next);
  }

  async function saveAttempt(nextDirection: PracticeDirection, words: WordResult[]) {
    if (postedRef.current) return;
    postedRef.current = true;
    const roundId = roundIdRef.current;
    setSaveStatus("saving");
    try {
      const res = await fetchJson("/api/progress/attempts", {
        method: "POST",
        body: JSON.stringify({
          gameId: "word-match",
          lessonId: ANIMALS_DECK.id,
          direction: nextDirection,
          startedAt: startedAtRef.current,
          words,
        }),
      });
      if (roundId !== roundIdRef.current) return;
      if (res.error || res.status !== 201) {
        setSaveStatus("error");
        return;
      }
      setSaveStatus("saved");
    } catch {
      if (roundId !== roundIdRef.current) return;
      setSaveStatus("error");
    }
  }

  function handlePick(choice: string) {
    if (!question || picked !== null) return;
    const correct = choice === question.answer;
    const nextResults = [...results, { wordId: question.word.id, correct }];
    setPicked(choice);
    setAnswered((count) => count + 1);
    if (correct) {
      setScore((count) => count + 1);
    }
    setResults(nextResults);
    if (isLast) {
      void saveAttempt(direction, nextResults);
    }
  }

  function handleNext() {
    setIndex((current) => current + 1);
    setPicked(null);
  }

  if (!question) {
    return null;
  }

  return (
    <div className="space-y-6">
      <PracticeDirectionToggle direction={direction} onChange={handleDirection} />
      <p className="text-sm text-mmw-muted">
        {t("apps.questionProgress")} {index + 1} / {total}
      </p>
      <p className="text-sm">
        {t("apps.score")}: {score} / {answered}
      </p>
      <div className="rounded-lg border border-mmw-border bg-mmw-surface p-4 sm:p-6">
        <p className="break-words text-4xl font-semibold tracking-tight sm:text-5xl">
          {question.prompt}
        </p>
        <p className="mt-4 text-sm text-mmw-muted">{t("apps.chooseAnswer")}</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {question.choices.map((choice) => {
            const answeredThis = picked !== null;
            const isCorrect = choice === question.answer;
            const isPicked = choice === picked;
            let className =
              "min-h-11 w-full rounded-md border border-mmw-border bg-mmw-input px-4 py-3 text-left text-lg font-medium text-mmw-fg break-words hover:bg-mmw-hover disabled:opacity-80";
            if (answeredThis && isCorrect) {
              className =
                "min-h-11 w-full rounded-md border border-green-600 bg-green-600/15 px-4 py-3 text-left text-lg font-medium text-mmw-fg break-words";
            } else if (answeredThis && isPicked) {
              className =
                "min-h-11 w-full rounded-md border border-red-600 bg-red-600/15 px-4 py-3 text-left text-lg font-medium text-mmw-fg break-words";
            }
            return (
              <button
                className={className}
                disabled={answeredThis}
                key={choice}
                onClick={() => handlePick(choice)}
                type="button"
              >
                {choice}
              </button>
            );
          })}
        </div>
        {picked !== null ? (
          <output className="mt-4 block text-sm font-medium">
            {picked === question.answer ? t("apps.correct") : t("apps.incorrect")}
          </output>
        ) : null}
        {picked !== null && !isLast ? (
          <button
            className="mt-4 min-h-11 rounded-md bg-mmw-accent px-4 py-2.5 text-sm font-semibold text-mmw-accent-fg hover:bg-mmw-accent-hover"
            onClick={handleNext}
            type="button"
          >
            {t("apps.nextQuestion")}
          </button>
        ) : null}
        {picked !== null && isLast ? (
          <div className="mt-4 space-y-3">
            <p className="text-lg font-semibold">{t("apps.roundComplete")}</p>
            <p>
              {t("apps.score")}: {score} / {answered}
            </p>
            {saveStatus === "saving" ? (
              <p className="text-sm text-mmw-muted">{t("apps.savingProgress")}</p>
            ) : null}
            {saveStatus === "saved" ? (
              <p className="text-sm text-mmw-muted">{t("apps.progressSaved")}</p>
            ) : null}
            {saveStatus === "error" ? (
              <p className="text-sm text-mmw-danger">{t("apps.progressSaveFailed")}</p>
            ) : null}
            <button
              className="min-h-11 rounded-md bg-mmw-accent px-4 py-2.5 text-sm font-semibold text-mmw-accent-fg hover:bg-mmw-accent-hover"
              onClick={() => resetRound(direction)}
              type="button"
            >
              {t("apps.playAgain")}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
