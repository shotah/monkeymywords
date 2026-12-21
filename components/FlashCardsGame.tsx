"use client";

import { useEffect, useRef, useState } from "react";
import { PracticeDirectionToggle } from "@/components/PracticeDirectionToggle";
import { useLanguage } from "@/components/LanguageProvider";
import { fetchJson } from "@/lib/fetch-json";
import { answerText, promptText, shuffle, type PracticeDirection } from "@/lib/games";
import { ANIMALS_DECK, type VocabWord } from "@/lib/vocab";

function unixNow(): number {
  return Math.floor(Date.now() / 1000);
}

function nextUnmarkedIndex(
  cards: VocabWord[],
  fromIndex: number,
  marks: Record<string, boolean>,
): number | null {
  const total = cards.length;
  for (let offset = 1; offset <= total; offset++) {
    const nextIndex = (fromIndex + offset) % total;
    const nextCard = cards[nextIndex];
    if (nextCard && marks[nextCard.id] === undefined) {
      return nextIndex;
    }
  }
  return null;
}

type SaveStatus = "idle" | "saving" | "saved" | "error";

export function FlashCardsGame() {
  const { t } = useLanguage();
  const [direction, setDirection] = useState<PracticeDirection>("zh-to-en");
  const [cards, setCards] = useState<VocabWord[]>(() => [...ANIMALS_DECK.words]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [marks, setMarks] = useState<Record<string, boolean>>({});
  const [startedAt, setStartedAt] = useState(unixNow);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const postedRef = useRef(false);
  const roundRef = useRef(0);

  const card = cards[index];
  const total = cards.length;
  const markedCount = Object.keys(marks).length;
  const complete = total > 0 && markedCount === total;
  const knewCount = Object.values(marks).filter(Boolean).length;
  const missedCount = markedCount - knewCount;
  const passed = complete && missedCount === 0;
  const currentMark = card ? marks[card.id] : undefined;

  function resetRound() {
    roundRef.current += 1;
    postedRef.current = false;
    setIndex(0);
    setFlipped(false);
    setMarks({});
    setStartedAt(unixNow());
    setSaveStatus("idle");
  }

  function showCard(nextIndex: number) {
    setIndex(nextIndex);
    setFlipped(false);
  }

  function handleDirection(next: PracticeDirection) {
    setDirection(next);
    resetRound();
  }

  function handleShuffle() {
    setCards(shuffle(ANIMALS_DECK.words));
    resetRound();
  }

  function handleMark(knew: boolean) {
    if (!card || complete || marks[card.id] !== undefined) {
      return;
    }
    const nextMarks = { ...marks, [card.id]: knew };
    setMarks(nextMarks);
    setFlipped(false);
    const nextIndex = nextUnmarkedIndex(cards, index, nextMarks);
    if (nextIndex !== null) {
      setIndex(nextIndex);
    }
  }

  useEffect(() => {
    if (!complete || postedRef.current) {
      return;
    }
    postedRef.current = true;
    const roundId = roundRef.current;
    const roundMarks = marks;
    const roundDirection = direction;
    const roundStartedAt = startedAt;
    setSaveStatus("saving");
    void (async () => {
      try {
        const res = await fetchJson("/api/progress/attempts", {
          method: "POST",
          body: JSON.stringify({
            gameId: "flash-cards",
            lessonId: ANIMALS_DECK.id,
            direction: roundDirection,
            startedAt: roundStartedAt,
            words: ANIMALS_DECK.words.map((word) => ({
              wordId: word.id,
              correct: roundMarks[word.id] === true,
            })),
          }),
        });
        if (roundRef.current !== roundId) {
          return;
        }
        setSaveStatus(res.error ? "error" : "saved");
      } catch {
        if (roundRef.current !== roundId) {
          return;
        }
        setSaveStatus("error");
      }
    })();
  }, [complete, direction, marks, startedAt]);

  if (!card) {
    return null;
  }

  return (
    <div className="space-y-6">
      <PracticeDirectionToggle direction={direction} onChange={handleDirection} />
      {complete ? (
        <div
          className={
            passed
              ? "space-y-3 rounded-lg border border-green-600 bg-green-600/15 p-6"
              : "space-y-3 rounded-lg border border-mmw-border bg-mmw-surface p-6"
          }
        >
          <p className="text-lg font-semibold">{t("apps.deckComplete")}</p>
          <p>
            {t("apps.knewCount")}: {knewCount} / {total}
          </p>
          <p>
            {t("apps.missedCount")}: {missedCount}
          </p>
          {saveStatus === "saving" ? (
            <p className="text-sm text-mmw-muted">{t("apps.savingProgress")}</p>
          ) : null}
          {saveStatus === "saved" ? (
            <p className="text-sm font-medium">{t("apps.progressSaved")}</p>
          ) : null}
          {saveStatus === "error" ? (
            <p className="text-sm text-mmw-danger">{t("apps.progressSaveFailed")}</p>
          ) : null}
          <button
            className="min-h-11 rounded-md bg-mmw-accent px-4 py-2.5 text-sm font-semibold text-mmw-accent-fg hover:bg-mmw-accent-hover"
            onClick={handleShuffle}
            type="button"
          >
            {t("apps.playAgain")}
          </button>
        </div>
      ) : (
        <>
          <p className="text-sm text-mmw-muted">
            {t("apps.cardProgress")} {index + 1} / {total}
          </p>
          <button
            className="flex min-h-48 w-full flex-col items-center justify-center gap-3 rounded-lg border border-mmw-border bg-mmw-surface px-4 py-8 text-center hover:bg-mmw-hover sm:min-h-56 sm:px-6 sm:py-10"
            onClick={() => setFlipped((current) => !current)}
            type="button"
          >
            <span className="break-words text-4xl font-semibold tracking-tight sm:text-5xl">
              {flipped ? answerText(card, direction) : promptText(card, direction)}
            </span>
            {flipped ? (
              <span className="break-words text-lg text-mmw-muted">
                {promptText(card, direction)}
              </span>
            ) : null}
          </button>
          <p className="text-sm text-mmw-muted">{t("apps.flashCardsHint")}</p>
          <p className="text-sm text-mmw-muted">{t("apps.markHint")}</p>
          {currentMark !== undefined ? (
            <p className="text-sm font-medium">
              {currentMark ? t("apps.knewIt") : t("apps.missedIt")}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              className="min-h-11 min-w-0 flex-1 rounded-md bg-mmw-accent px-4 py-2.5 text-sm font-semibold text-mmw-accent-fg hover:bg-mmw-accent-hover disabled:opacity-80 sm:flex-none"
              disabled={currentMark !== undefined}
              onClick={() => handleMark(true)}
              type="button"
            >
              {t("apps.knewIt")}
            </button>
            <button
              className="min-h-11 min-w-0 flex-1 rounded-md border border-mmw-border bg-mmw-surface px-4 py-2.5 text-sm font-medium text-mmw-fg hover:bg-mmw-hover disabled:opacity-80 sm:flex-none"
              disabled={currentMark !== undefined}
              onClick={() => handleMark(false)}
              type="button"
            >
              {t("apps.missedIt")}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              className="min-h-11 rounded-md border border-mmw-border bg-mmw-surface px-4 py-2.5 text-sm font-medium text-mmw-fg hover:bg-mmw-hover"
              onClick={() => showCard((index - 1 + total) % total)}
              type="button"
            >
              {t("apps.previous")}
            </button>
            <button
              className="min-h-11 rounded-md border border-mmw-border bg-mmw-surface px-4 py-2.5 text-sm font-medium text-mmw-fg hover:bg-mmw-hover"
              onClick={() => showCard((index + 1) % total)}
              type="button"
            >
              {t("apps.next")}
            </button>
            <button
              className="min-h-11 rounded-md border border-mmw-border bg-mmw-surface px-4 py-2.5 text-sm font-medium text-mmw-fg hover:bg-mmw-hover"
              onClick={handleShuffle}
              type="button"
            >
              {t("apps.shuffle")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
