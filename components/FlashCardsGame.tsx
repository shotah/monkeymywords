"use client";

import { useState } from "react";
import { PracticeDirectionToggle } from "@/components/PracticeDirectionToggle";
import { useLanguage } from "@/components/LanguageProvider";
import { answerText, promptText, shuffle, type PracticeDirection } from "@/lib/games";
import { ANIMALS_DECK, type VocabWord } from "@/lib/vocab";

export function FlashCardsGame() {
  const { t } = useLanguage();
  const [direction, setDirection] = useState<PracticeDirection>("zh-to-en");
  const [cards, setCards] = useState<VocabWord[]>(() => [...ANIMALS_DECK.words]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const card = cards[index];
  const total = cards.length;

  function showCard(nextIndex: number) {
    setIndex(nextIndex);
    setFlipped(false);
  }

  function handleDirection(next: PracticeDirection) {
    setDirection(next);
    setFlipped(false);
  }

  function handleShuffle() {
    setCards(shuffle(ANIMALS_DECK.words));
    setIndex(0);
    setFlipped(false);
  }

  if (!card) {
    return null;
  }

  return (
    <div className="space-y-6">
      <PracticeDirectionToggle direction={direction} onChange={handleDirection} />
      <p className="text-sm text-mmw-muted">
        {t("apps.cardProgress")} {index + 1} / {total}
      </p>
      <button
        className="flex min-h-56 w-full flex-col items-center justify-center gap-3 rounded-lg border border-mmw-border bg-mmw-surface px-6 py-10 text-center hover:bg-mmw-hover"
        onClick={() => setFlipped((current) => !current)}
        type="button"
      >
        <span className="text-4xl font-semibold tracking-tight sm:text-5xl">
          {flipped ? answerText(card, direction) : promptText(card, direction)}
        </span>
        {flipped ? (
          <span className="text-lg text-mmw-muted">{promptText(card, direction)}</span>
        ) : null}
      </button>
      <p className="text-sm text-mmw-muted">{t("apps.flashCardsHint")}</p>
      <div className="flex flex-wrap gap-2">
        <button
          className="rounded-md border border-mmw-border bg-mmw-surface px-4 py-2 text-sm font-medium text-mmw-fg hover:bg-mmw-hover"
          onClick={() => showCard((index - 1 + total) % total)}
          type="button"
        >
          {t("apps.previous")}
        </button>
        <button
          className="rounded-md bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
          onClick={() => showCard((index + 1) % total)}
          type="button"
        >
          {t("apps.next")}
        </button>
        <button
          className="rounded-md border border-mmw-border bg-mmw-surface px-4 py-2 text-sm font-medium text-mmw-fg hover:bg-mmw-hover"
          onClick={handleShuffle}
          type="button"
        >
          {t("apps.shuffle")}
        </button>
      </div>
    </div>
  );
}
