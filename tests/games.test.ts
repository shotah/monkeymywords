import { describe, expect, it } from "vitest";
import { answerText, buildMatchRound, promptText, shuffle } from "@/lib/games";
import { ANIMALS_DECK, getStarterDeck } from "@/lib/vocab";

const CAT = ANIMALS_DECK.words[0];

describe("promptText and answerText", () => {
  it("returns Chinese prompt and English answer for zh-to-en", () => {
    expect(CAT).toBeDefined();
    if (!CAT) return;
    expect(promptText(CAT, "zh-to-en")).toBe("猫");
    expect(answerText(CAT, "zh-to-en")).toBe("cat");
  });

  it("returns English prompt and Chinese answer for en-to-zh", () => {
    expect(CAT).toBeDefined();
    if (!CAT) return;
    expect(promptText(CAT, "en-to-zh")).toBe("cat");
    expect(answerText(CAT, "en-to-zh")).toBe("猫");
  });
});

describe("shuffle", () => {
  it("does not mutate the input", () => {
    const items = ["a", "b", "c", "d"];
    const original = [...items];
    const shuffled = shuffle(items, () => 0);
    expect(items).toEqual(original);
    expect(shuffled).not.toBe(items);
  });

  it("is deterministic with an injected random", () => {
    const items = [1, 2, 3, 4, 5];
    const first = shuffle(items, sequenceRandom([0.1, 0.8, 0.3, 0.6]));
    const second = shuffle(items, sequenceRandom([0.1, 0.8, 0.3, 0.6]));
    expect(first).toEqual(second);
    expect(first).not.toEqual(items);
  });
});

describe("buildMatchRound", () => {
  it("returns one question per word", () => {
    const round = buildMatchRound(ANIMALS_DECK, "zh-to-en", () => 0.5);
    expect(round).toHaveLength(ANIMALS_DECK.words.length);
    expect(round.map((question) => question.word.id).sort()).toEqual(
      ANIMALS_DECK.words.map((word) => word.id).sort(),
    );
  });

  it("includes the correct answer in each question's choices", () => {
    const round = buildMatchRound(ANIMALS_DECK, "en-to-zh", () => 0.2);
    for (const question of round) {
      expect(question.choices).toContain(question.answer);
    }
  });

  it("keeps choices unique", () => {
    const round = buildMatchRound(ANIMALS_DECK, "zh-to-en", () => 0.7);
    for (const question of round) {
      expect(new Set(question.choices).size).toBe(question.choices.length);
    }
  });

  it("uses Chinese prompts and English answers for zh-to-en on ANIMALS_DECK", () => {
    const chinese = new Set(ANIMALS_DECK.words.map((word) => word.zh));
    const english = new Set(ANIMALS_DECK.words.map((word) => word.en));
    const round = buildMatchRound(ANIMALS_DECK, "zh-to-en", () => 0.4);
    for (const question of round) {
      expect(chinese.has(question.prompt)).toBe(true);
      expect(english.has(question.answer)).toBe(true);
      expect(question.prompt).toBe(question.word.zh);
      expect(question.answer).toBe(question.word.en);
    }
  });
});

describe("getStarterDeck", () => {
  it("returns ANIMALS_DECK for animals", () => {
    expect(getStarterDeck("animals")).toBe(ANIMALS_DECK);
  });

  it("returns undefined for an unknown id", () => {
    expect(getStarterDeck("unknown")).toBeUndefined();
  });
});

function sequenceRandom(values: number[]): () => number {
  let index = 0;
  return () => {
    const value = values[index] ?? 0;
    index += 1;
    return value;
  };
}
