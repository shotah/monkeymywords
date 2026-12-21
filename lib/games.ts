import type { VocabDeck, VocabWord } from "@/lib/vocab";

export type PracticeDirection = "zh-to-en" | "en-to-zh";

export function promptText(word: VocabWord, direction: PracticeDirection): string {
  return direction === "zh-to-en" ? word.zh : word.en;
}

export function answerText(word: VocabWord, direction: PracticeDirection): string {
  return direction === "zh-to-en" ? word.en : word.zh;
}

export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const current = result[i] as T;
    result[i] = result[j] as T;
    result[j] = current;
  }
  return result;
}

export type MatchQuestion = {
  word: VocabWord;
  prompt: string;
  answer: string;
  choices: string[];
};

export function buildMatchRound(
  deck: VocabDeck,
  direction: PracticeDirection,
  random: () => number = Math.random,
): MatchQuestion[] {
  return shuffle(deck.words, random).map((word) => {
    const prompt = promptText(word, direction);
    const answer = answerText(word, direction);
    const distractors = uniqueStrings(
      deck.words
        .filter((other) => other.id !== word.id)
        .map((other) => answerText(other, direction))
        .filter((choice) => choice !== answer),
    );
    const selected = shuffle(distractors, random).slice(0, 3);
    return {
      word,
      prompt,
      answer,
      choices: shuffle([answer, ...selected], random),
    };
  });
}

function uniqueStrings(values: readonly string[]): string[] {
  return [...new Set(values)];
}
