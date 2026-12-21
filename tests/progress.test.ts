import { describe, expect, it } from "vitest";
import { HttpError } from "@/lib/http-error";
import {
  attemptPassed,
  resolveStartedAt,
  scoreCompletedAttempt,
  summarizeLearnerAttempts,
  summarizeLessonProgress,
  validateCompletedAttempt,
  type AttemptWordInput,
  type StoredAttempt,
  type StoredAttemptWord,
} from "@/lib/progress";
import { ANIMALS_DECK } from "@/lib/vocab";

function allCorrectWords(): AttemptWordInput[] {
  return ANIMALS_DECK.words.map((word) => ({ wordId: word.id, correct: true }));
}

function validInput(overrides: Record<string, unknown> = {}) {
  return {
    gameId: "word-match",
    lessonId: "animals",
    direction: "zh-to-en",
    words: allCorrectWords(),
    ...overrides,
  };
}

function expectBadRequest(fn: () => unknown): void {
  try {
    fn();
    throw new Error("expected HttpError 400");
  } catch (error) {
    expect(error).toBeInstanceOf(HttpError);
    expect((error as HttpError).status).toBe(400);
  }
}

describe("validateCompletedAttempt", () => {
  it("accepts a complete animals word-match round", () => {
    const validated = validateCompletedAttempt(validInput());
    expect(validated.gameId).toBe("word-match");
    expect(validated.lessonId).toBe("animals");
    expect(validated.direction).toBe("zh-to-en");
    expect(validated.words).toHaveLength(ANIMALS_DECK.words.length);
  });

  it("rejects an unknown game", () => {
    expect(() => validateCompletedAttempt(validInput({ gameId: "quiz" }))).toThrow(HttpError);
    expectBadRequest(() => validateCompletedAttempt(validInput({ gameId: "quiz" })));
  });

  it("rejects an unknown lesson", () => {
    expect(() => validateCompletedAttempt(validInput({ lessonId: "colors" }))).toThrow(HttpError);
    expectBadRequest(() => validateCompletedAttempt(validInput({ lessonId: "colors" })));
  });

  it("rejects an unknown direction", () => {
    expect(() => validateCompletedAttempt(validInput({ direction: "zh-to-zh" }))).toThrow(
      HttpError,
    );
    expectBadRequest(() => validateCompletedAttempt(validInput({ direction: "zh-to-zh" })));
  });

  it("rejects a missing word id", () => {
    const words = allCorrectWords().slice(1);
    expect(() => validateCompletedAttempt(validInput({ words }))).toThrow(HttpError);
    expectBadRequest(() => validateCompletedAttempt(validInput({ words })));
  });

  it("rejects a duplicate word id", () => {
    const words = allCorrectWords();
    const first = words[0];
    if (!first) throw new Error("deck is empty");
    words[1] = { wordId: first.wordId, correct: true };
    expect(() => validateCompletedAttempt(validInput({ words }))).toThrow(HttpError);
    expectBadRequest(() => validateCompletedAttempt(validInput({ words })));
  });

  it("rejects an extra word id", () => {
    const words = [...allCorrectWords(), { wordId: "dragon", correct: true }];
    expect(() => validateCompletedAttempt(validInput({ words }))).toThrow(HttpError);
    expectBadRequest(() => validateCompletedAttempt(validInput({ words })));
  });

  it("rejects a non-boolean correct flag", () => {
    const words = allCorrectWords().map((word, index) =>
      index === 0 ? { wordId: word.wordId, correct: 1 } : word,
    );
    expect(() => validateCompletedAttempt(validInput({ words }))).toThrow(HttpError);
    expectBadRequest(() => validateCompletedAttempt(validInput({ words })));
  });
});

describe("scoreCompletedAttempt and attemptPassed", () => {
  it("passes when every word is correct", () => {
    const score = scoreCompletedAttempt(allCorrectWords(), ANIMALS_DECK.words.length);
    expect(score).toEqual({
      correctCount: ANIMALS_DECK.words.length,
      totalCount: ANIMALS_DECK.words.length,
      passed: true,
    });
    expect(attemptPassed(score.correctCount, score.totalCount)).toBe(true);
  });

  it("fails when one word is missed", () => {
    const words = allCorrectWords();
    const first = words[0];
    if (!first) throw new Error("deck is empty");
    words[0] = { wordId: first.wordId, correct: false };
    const score = scoreCompletedAttempt(words, ANIMALS_DECK.words.length);
    expect(score.correctCount).toBe(ANIMALS_DECK.words.length - 1);
    expect(score.passed).toBe(false);
    expect(attemptPassed(score.correctCount, score.totalCount)).toBe(false);
  });
});

describe("resolveStartedAt", () => {
  it("keeps a positive integer client start", () => {
    expect(resolveStartedAt(1_760_000_000, 1_760_000_100)).toBe(1_760_000_000);
  });

  it("falls back to finished_at when start is missing or invalid", () => {
    expect(resolveStartedAt(undefined, 50)).toBe(50);
    expect(resolveStartedAt(0, 50)).toBe(50);
    expect(resolveStartedAt(-1, 50)).toBe(50);
    expect(resolveStartedAt(1.5, 50)).toBe(50);
    expect(resolveStartedAt("50", 50)).toBe(50);
  });
});

describe("summarizeLessonProgress", () => {
  const failThenPass: StoredAttempt[] = [
    {
      id: "a1",
      lessonId: "animals",
      gameId: "word-match",
      direction: "zh-to-en",
      finishedAt: 10,
      correctCount: 8,
      totalCount: 10,
      passed: false,
    },
    {
      id: "a2",
      lessonId: "animals",
      gameId: "word-match",
      direction: "zh-to-en",
      finishedAt: 20,
      correctCount: 9,
      totalCount: 10,
      passed: false,
    },
    {
      id: "a3",
      lessonId: "animals",
      gameId: "word-match",
      direction: "zh-to-en",
      finishedAt: 30,
      correctCount: 10,
      totalCount: 10,
      passed: true,
    },
  ];

  const words: StoredAttemptWord[] = [
    { attemptId: "a1", wordId: "dog", correct: false },
    { attemptId: "a1", wordId: "cat", correct: false },
    { attemptId: "a2", wordId: "dog", correct: false },
    { attemptId: "a3", wordId: "dog", correct: true },
  ];

  it("counts attempts before the first pass", () => {
    const [lesson] = summarizeLessonProgress(failThenPass, words);
    expect(lesson?.attemptCount).toBe(3);
    expect(lesson?.passCount).toBe(1);
    expect(lesson?.attemptsBeforeFirstPass).toBe(2);
    expect(lesson?.latestScore).toEqual({ correct: 10, total: 10 });
    expect(lesson?.latestPassed).toBe(true);
    expect(lesson?.lastFinishedAt).toBe(30);
  });

  it("leaves attemptsBeforeFirstPass null until the first pass", () => {
    const [lesson] = summarizeLessonProgress(failThenPass.slice(0, 2), words);
    expect(lesson?.attemptsBeforeFirstPass).toBeNull();
    expect(lesson?.passCount).toBe(0);
  });

  it("counts missed words from incorrect results", () => {
    const [lesson] = summarizeLessonProgress(failThenPass, words);
    expect(lesson?.missedWords).toEqual([
      { wordId: "cat", missCount: 1 },
      { wordId: "dog", missCount: 2 },
    ]);
  });

  it("keeps directions separate", () => {
    const attempts: StoredAttempt[] = [
      ...failThenPass,
      {
        id: "b1",
        lessonId: "animals",
        gameId: "word-match",
        direction: "en-to-zh",
        finishedAt: 40,
        correctCount: 7,
        totalCount: 10,
        passed: false,
      },
    ];
    const lessons = summarizeLessonProgress(attempts, [
      ...words,
      { attemptId: "b1", wordId: "cat", correct: false },
    ]);
    expect(lessons).toHaveLength(2);
    const zhToEn = lessons.find((lesson) => lesson.direction === "zh-to-en");
    const enToZh = lessons.find((lesson) => lesson.direction === "en-to-zh");
    expect(zhToEn?.attemptCount).toBe(3);
    expect(zhToEn?.missedWords).toEqual([
      { wordId: "cat", missCount: 1 },
      { wordId: "dog", missCount: 2 },
    ]);
    expect(enToZh?.attemptCount).toBe(1);
    expect(enToZh?.attemptsBeforeFirstPass).toBeNull();
    expect(enToZh?.missedWords).toEqual([{ wordId: "cat", missCount: 1 }]);
  });

  it("returns an empty list when there are no attempts", () => {
    expect(summarizeLessonProgress([], [])).toEqual([]);
  });
});

describe("summarizeLearnerAttempts", () => {
  it("rolls up total attempts and the latest result", () => {
    expect(
      summarizeLearnerAttempts([
        {
          id: "a1",
          lessonId: "animals",
          gameId: "flash-cards",
          direction: "zh-to-en",
          finishedAt: 10,
          correctCount: 10,
          totalCount: 10,
          passed: true,
        },
        {
          id: "a2",
          lessonId: "animals",
          gameId: "word-match",
          direction: "en-to-zh",
          finishedAt: 20,
          correctCount: 8,
          totalCount: 10,
          passed: false,
        },
      ]),
    ).toEqual({
      attemptCount: 2,
      lastFinishedAt: 20,
      latestPassed: false,
    });
  });
});
