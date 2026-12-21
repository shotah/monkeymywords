"use client";

import { useState } from "react";
import { PracticeDirectionToggle } from "@/components/PracticeDirectionToggle";
import { useLanguage } from "@/components/LanguageProvider";
import { buildMatchRound, type MatchQuestion, type PracticeDirection } from "@/lib/games";
import { ANIMALS_DECK } from "@/lib/vocab";

/** Keep first-render order stable for SSR; Fisher–Yates with j === i. */
function keepOrder(): number {
  return 0.999999;
}

function startRound(direction: PracticeDirection, random?: () => number): MatchQuestion[] {
  return buildMatchRound(ANIMALS_DECK, direction, random);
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

  const question = questions[index];
  const total = questions.length;
  const isLast = index === total - 1;

  function resetRound(nextDirection: PracticeDirection) {
    setQuestions(startRound(nextDirection));
    setIndex(0);
    setPicked(null);
    setScore(0);
    setAnswered(0);
  }

  function handleDirection(next: PracticeDirection) {
    setDirection(next);
    resetRound(next);
  }

  function handlePick(choice: string) {
    if (!question || picked !== null) return;
    setPicked(choice);
    setAnswered((count) => count + 1);
    if (choice === question.answer) {
      setScore((count) => count + 1);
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
      <div className="rounded-lg border border-mmw-border bg-mmw-surface p-6">
        <p className="text-4xl font-semibold tracking-tight sm:text-5xl">{question.prompt}</p>
        <p className="mt-4 text-sm text-mmw-muted">{t("apps.chooseAnswer")}</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {question.choices.map((choice) => {
            const answeredThis = picked !== null;
            const isCorrect = choice === question.answer;
            const isPicked = choice === picked;
            let className =
              "rounded-md border border-mmw-border bg-mmw-input px-4 py-3 text-left text-lg font-medium text-mmw-fg hover:bg-mmw-hover disabled:opacity-80";
            if (answeredThis && isCorrect) {
              className =
                "rounded-md border border-green-600 bg-green-600/15 px-4 py-3 text-left text-lg font-medium text-mmw-fg";
            } else if (answeredThis && isPicked) {
              className =
                "rounded-md border border-red-600 bg-red-600/15 px-4 py-3 text-left text-lg font-medium text-mmw-fg";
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
            className="mt-4 rounded-md bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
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
            <button
              className="rounded-md bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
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
