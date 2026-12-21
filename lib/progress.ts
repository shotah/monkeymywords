import { and, asc, eq, inArray, max } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { HttpError } from "@/lib/http-error";
import type { PracticeDirection } from "@/lib/games";
import { primaryRole, type AppRole } from "@/lib/roles";
import { getStarterDeck, type VocabDeck } from "@/lib/vocab";

export type { PracticeDirection };

export const PRACTICE_GAME_IDS = ["flash-cards", "word-match"] as const;
export type PracticeGameId = (typeof PRACTICE_GAME_IDS)[number];

export const PRACTICE_DIRECTIONS = ["zh-to-en", "en-to-zh"] as const;

export type AttemptWordInput = {
  wordId: string;
  correct: boolean;
};

export type CompletedAttemptInput = {
  gameId: unknown;
  lessonId: unknown;
  direction: unknown;
  words: unknown;
};

export type ValidatedCompletedAttempt = {
  gameId: PracticeGameId;
  lessonId: string;
  direction: PracticeDirection;
  words: AttemptWordInput[];
  deck: VocabDeck;
};

export type AttemptScore = {
  correctCount: number;
  totalCount: number;
  passed: boolean;
};

export type SavedAttempt = {
  attemptId: string;
  correctCount: number;
  totalCount: number;
  passed: boolean;
};

export type ProgressUser = {
  id: string;
  name: string;
  email: string;
  role: AppRole;
};

export type MissedWordCount = {
  wordId: string;
  missCount: number;
};

export type ProgressLessonSummary = {
  lessonId: string;
  gameId: string;
  direction: string;
  attemptCount: number;
  passCount: number;
  attemptsBeforeFirstPass: number | null;
  latestScore: { correct: number; total: number };
  latestPassed: boolean;
  lastFinishedAt: number;
  missedWords: MissedWordCount[];
};

export type ProgressSummary = {
  user: ProgressUser;
  lessons: ProgressLessonSummary[];
};

export type StoredAttempt = {
  id: string;
  lessonId: string;
  gameId: string;
  direction: string;
  finishedAt: number;
  correctCount: number;
  totalCount: number;
  passed: boolean;
};

export type StoredAttemptWord = {
  attemptId: string;
  wordId: string;
  correct: boolean;
};

export type TeacherProgressGroupRollup = {
  id: string;
  name: string;
  learnerCount: number;
  lastFinishedAt: number | null;
};

export type TeacherProgressRollup = {
  groups: TeacherProgressGroupRollup[];
};

export type TeacherGroupLearnerProgress = {
  id: string;
  name: string;
  email: string;
  role: AppRole | null;
  image: string | null;
  attemptCount: number;
  lastFinishedAt: number | null;
  latestPassed: boolean | null;
};

export type TeacherGroupProgress = {
  group: { id: string; name: string };
  learners: TeacherGroupLearnerProgress[];
};

export function isPracticeGameId(value: unknown): value is PracticeGameId {
  return PRACTICE_GAME_IDS.some((gameId) => gameId === value);
}

export function isPracticeDirection(value: unknown): value is PracticeDirection {
  return PRACTICE_DIRECTIONS.some((direction) => direction === value);
}

/** Pass requires every word correct. One helper owns the 100% rule. */
export function attemptPassed(correctCount: number, totalCount: number): boolean {
  return totalCount > 0 && correctCount === totalCount;
}

export function scoreCompletedAttempt(
  words: readonly AttemptWordInput[],
  totalCount: number,
): AttemptScore {
  const correctCount = words.reduce((count, word) => count + (word.correct ? 1 : 0), 0);
  return {
    correctCount,
    totalCount,
    passed: attemptPassed(correctCount, totalCount),
  };
}

export function resolveStartedAt(startedAt: unknown, finishedAt: number): number {
  if (typeof startedAt === "number" && Number.isInteger(startedAt) && startedAt > 0) {
    return startedAt;
  }
  return finishedAt;
}

export function validateCompletedAttempt(input: CompletedAttemptInput): ValidatedCompletedAttempt {
  if (!isPracticeGameId(input.gameId)) {
    throw new HttpError("Invalid gameId", 400);
  }
  if (typeof input.lessonId !== "string" || input.lessonId.length === 0) {
    throw new HttpError("Invalid lessonId", 400);
  }
  const deck = getStarterDeck(input.lessonId);
  if (!deck) {
    throw new HttpError("Invalid lessonId", 400);
  }
  if (!isPracticeDirection(input.direction)) {
    throw new HttpError("Invalid direction", 400);
  }

  const words = parseAttemptWords(input.words, deck);
  return {
    gameId: input.gameId,
    lessonId: deck.id,
    direction: input.direction,
    words,
    deck,
  };
}

function parseAttemptWords(words: unknown, deck: VocabDeck): AttemptWordInput[] {
  if (!Array.isArray(words)) {
    throw new HttpError("Invalid words", 400);
  }

  const expectedIds = new Set(deck.words.map((word) => word.id));
  const seen = new Set<string>();
  const parsed: AttemptWordInput[] = [];

  for (const entry of words) {
    if (entry === null || typeof entry !== "object") {
      throw new HttpError("Invalid words", 400);
    }
    const wordId = "wordId" in entry ? entry.wordId : undefined;
    const correct = "correct" in entry ? entry.correct : undefined;
    if (typeof wordId !== "string" || wordId.length === 0) {
      throw new HttpError("Invalid words", 400);
    }
    if (typeof correct !== "boolean") {
      throw new HttpError("Invalid words", 400);
    }
    if (!expectedIds.has(wordId)) {
      throw new HttpError("Invalid words", 400);
    }
    if (seen.has(wordId)) {
      throw new HttpError("Invalid words", 400);
    }
    seen.add(wordId);
    parsed.push({ wordId, correct });
  }

  if (seen.size !== expectedIds.size) {
    throw new HttpError("Invalid words", 400);
  }
  for (const wordId of expectedIds) {
    if (!seen.has(wordId)) {
      throw new HttpError("Invalid words", 400);
    }
  }

  return parsed;
}

function compareAttempts(a: StoredAttempt, b: StoredAttempt): number {
  if (a.finishedAt !== b.finishedAt) {
    return a.finishedAt - b.finishedAt;
  }
  return a.id.localeCompare(b.id);
}

function lessonGroupKey(attempt: Pick<StoredAttempt, "lessonId" | "gameId" | "direction">): string {
  return `${attempt.lessonId}\0${attempt.gameId}\0${attempt.direction}`;
}

export function summarizeLessonProgress(
  attempts: readonly StoredAttempt[],
  words: readonly StoredAttemptWord[],
): ProgressLessonSummary[] {
  const wordsByAttempt = new Map<string, StoredAttemptWord[]>();
  for (const word of words) {
    const list = wordsByAttempt.get(word.attemptId);
    if (list) {
      list.push(word);
    } else {
      wordsByAttempt.set(word.attemptId, [word]);
    }
  }

  const grouped = new Map<string, StoredAttempt[]>();
  for (const attempt of attempts) {
    const key = lessonGroupKey(attempt);
    const list = grouped.get(key);
    if (list) {
      list.push(attempt);
    } else {
      grouped.set(key, [attempt]);
    }
  }

  const lessons: ProgressLessonSummary[] = [];
  for (const group of grouped.values()) {
    const ordered = [...group].sort(compareAttempts);
    const first = ordered[0];
    const latest = ordered[ordered.length - 1];
    if (!first || !latest) {
      continue;
    }

    let passCount = 0;
    let firstPassIndex = -1;
    for (let i = 0; i < ordered.length; i++) {
      const attempt = ordered[i];
      if (!attempt) continue;
      if (attempt.passed) {
        passCount += 1;
        if (firstPassIndex === -1) {
          firstPassIndex = i;
        }
      }
    }

    const missCounts = new Map<string, number>();
    for (const attempt of ordered) {
      for (const word of wordsByAttempt.get(attempt.id) ?? []) {
        if (!word.correct) {
          missCounts.set(word.wordId, (missCounts.get(word.wordId) ?? 0) + 1);
        }
      }
    }

    const missedWords = [...missCounts.entries()]
      .map(([wordId, missCount]) => ({ wordId, missCount }))
      .sort((a, b) => a.wordId.localeCompare(b.wordId));

    lessons.push({
      lessonId: first.lessonId,
      gameId: first.gameId,
      direction: first.direction,
      attemptCount: ordered.length,
      passCount,
      attemptsBeforeFirstPass: firstPassIndex === -1 ? null : firstPassIndex,
      latestScore: { correct: latest.correctCount, total: latest.totalCount },
      latestPassed: latest.passed,
      lastFinishedAt: latest.finishedAt,
      missedWords,
    });
  }

  lessons.sort((a, b) => {
    const lesson = a.lessonId.localeCompare(b.lessonId);
    if (lesson !== 0) return lesson;
    const game = a.gameId.localeCompare(b.gameId);
    if (game !== 0) return game;
    return a.direction.localeCompare(b.direction);
  });

  return lessons;
}

export function summarizeLearnerAttempts(attempts: readonly StoredAttempt[]): {
  attemptCount: number;
  lastFinishedAt: number | null;
  latestPassed: boolean | null;
} {
  if (attempts.length === 0) {
    return { attemptCount: 0, lastFinishedAt: null, latestPassed: null };
  }
  const ordered = [...attempts].sort(compareAttempts);
  const latest = ordered[ordered.length - 1];
  return {
    attemptCount: attempts.length,
    lastFinishedAt: latest?.finishedAt ?? null,
    latestPassed: latest?.passed ?? null,
  };
}

async function loadDb() {
  const { getDb } = await import("@/lib/db");
  return getDb();
}

async function loadSchema() {
  return import("@/lib/db/schema");
}

export async function saveCompletedAttempt(input: {
  userId: string;
  gameId: unknown;
  lessonId: unknown;
  direction: unknown;
  startedAt?: unknown;
  words: unknown;
}): Promise<SavedAttempt> {
  const validated = validateCompletedAttempt(input);
  const score = scoreCompletedAttempt(validated.words, validated.deck.words.length);
  const finishedAt = Math.floor(Date.now() / 1000);
  const startedAt = resolveStartedAt(input.startedAt, finishedAt);

  const db = await loadDb();
  const { practiceAttempts, practiceAttemptWords } = await loadSchema();
  const { newId } = await import("@/lib/access");
  const attemptId = newId();

  const statements: BatchItem<"sqlite">[] = [
    db.insert(practiceAttempts).values({
      id: attemptId,
      user_id: input.userId,
      game_id: validated.gameId,
      lesson_id: validated.lessonId,
      direction: validated.direction,
      started_at: startedAt,
      finished_at: finishedAt,
      correct_count: score.correctCount,
      total_count: score.totalCount,
      passed: score.passed ? 1 : 0,
    }),
    ...validated.words.map((word) =>
      db.insert(practiceAttemptWords).values({
        attempt_id: attemptId,
        word_id: word.wordId,
        correct: word.correct ? 1 : 0,
      }),
    ),
  ];

  const [first, ...rest] = statements;
  if (!first) {
    throw new HttpError("Failed to save attempt", 500);
  }
  await db.batch([first, ...rest]);

  return {
    attemptId,
    correctCount: score.correctCount,
    totalCount: score.totalCount,
    passed: score.passed,
  };
}

async function requireProgressUser(userId: string): Promise<ProgressUser> {
  const db = await loadDb();
  const { user } = await loadSchema();
  const row = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    })
    .from(user)
    .where(eq(user.id, userId))
    .get();

  if (!row) {
    throw new HttpError("User not found", 404);
  }
  const role = primaryRole(row.role);
  if (!role) {
    throw new HttpError("User not found", 404);
  }
  return { id: row.id, name: row.name, email: row.email, role };
}

export async function loadProgressSummary(userId: string): Promise<ProgressSummary> {
  const progressUser = await requireProgressUser(userId);
  const db = await loadDb();
  const { practiceAttempts, practiceAttemptWords } = await loadSchema();

  const attemptRows = await db
    .select({
      id: practiceAttempts.id,
      lesson_id: practiceAttempts.lesson_id,
      game_id: practiceAttempts.game_id,
      direction: practiceAttempts.direction,
      finished_at: practiceAttempts.finished_at,
      correct_count: practiceAttempts.correct_count,
      total_count: practiceAttempts.total_count,
      passed: practiceAttempts.passed,
    })
    .from(practiceAttempts)
    .where(eq(practiceAttempts.user_id, userId))
    .orderBy(asc(practiceAttempts.finished_at));

  const attempts: StoredAttempt[] = attemptRows.map((row) => ({
    id: row.id,
    lessonId: row.lesson_id,
    gameId: row.game_id,
    direction: row.direction,
    finishedAt: row.finished_at,
    correctCount: row.correct_count,
    totalCount: row.total_count,
    passed: row.passed === 1,
  }));

  let words: StoredAttemptWord[] = [];
  if (attempts.length > 0) {
    const wordRows = await db
      .select({
        attempt_id: practiceAttemptWords.attempt_id,
        word_id: practiceAttemptWords.word_id,
        correct: practiceAttemptWords.correct,
      })
      .from(practiceAttemptWords)
      .where(
        inArray(
          practiceAttemptWords.attempt_id,
          attempts.map((attempt) => attempt.id),
        ),
      );
    words = wordRows.map((row) => ({
      attemptId: row.attempt_id,
      wordId: row.word_id,
      correct: row.correct === 1,
    }));
  }

  return {
    user: progressUser,
    lessons: summarizeLessonProgress(attempts, words),
  };
}

export async function loadTeacherProgressRollup(
  teacherUserId: string,
): Promise<TeacherProgressRollup> {
  const db = await loadDb();
  const { groups, groupStudents, groupTeachers, practiceAttempts } = await loadSchema();

  const groupRows = await db
    .select({
      id: groups.id,
      name: groups.name,
    })
    .from(groups)
    .innerJoin(groupTeachers, eq(groupTeachers.group_id, groups.id))
    .where(eq(groupTeachers.teacher_user_id, teacherUserId))
    .orderBy(asc(groups.name));

  const rollup: TeacherProgressGroupRollup[] = [];
  for (const group of groupRows) {
    const members = await db
      .select({ student_user_id: groupStudents.student_user_id })
      .from(groupStudents)
      .where(eq(groupStudents.group_id, group.id));

    let lastFinishedAt: number | null = null;
    if (members.length > 0) {
      const latest = await db
        .select({ lastFinishedAt: max(practiceAttempts.finished_at) })
        .from(practiceAttempts)
        .innerJoin(groupStudents, eq(groupStudents.student_user_id, practiceAttempts.user_id))
        .where(eq(groupStudents.group_id, group.id))
        .get();
      lastFinishedAt = latest?.lastFinishedAt ?? null;
    }

    rollup.push({
      id: group.id,
      name: group.name,
      learnerCount: members.length,
      lastFinishedAt,
    });
  }

  return { groups: rollup };
}

export async function loadTeacherGroupProgress(
  teacherUserId: string,
  groupId: string,
): Promise<TeacherGroupProgress> {
  const db = await loadDb();
  const { groups, groupStudents, groupTeachers, practiceAttempts, user } = await loadSchema();

  const group = await db
    .select({
      id: groups.id,
      name: groups.name,
    })
    .from(groups)
    .innerJoin(groupTeachers, eq(groupTeachers.group_id, groups.id))
    .where(and(eq(groups.id, groupId), eq(groupTeachers.teacher_user_id, teacherUserId)))
    .get();

  if (!group) {
    throw new HttpError("Group not found", 404);
  }

  const members = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      image: user.image,
    })
    .from(groupStudents)
    .innerJoin(user, eq(user.id, groupStudents.student_user_id))
    .where(eq(groupStudents.group_id, group.id))
    .orderBy(asc(user.name));

  const learners: TeacherGroupLearnerProgress[] = [];
  for (const member of members) {
    const attemptRows = await db
      .select({
        id: practiceAttempts.id,
        lesson_id: practiceAttempts.lesson_id,
        game_id: practiceAttempts.game_id,
        direction: practiceAttempts.direction,
        finished_at: practiceAttempts.finished_at,
        correct_count: practiceAttempts.correct_count,
        total_count: practiceAttempts.total_count,
        passed: practiceAttempts.passed,
      })
      .from(practiceAttempts)
      .where(eq(practiceAttempts.user_id, member.id));

    const summary = summarizeLearnerAttempts(
      attemptRows.map((row) => ({
        id: row.id,
        lessonId: row.lesson_id,
        gameId: row.game_id,
        direction: row.direction,
        finishedAt: row.finished_at,
        correctCount: row.correct_count,
        totalCount: row.total_count,
        passed: row.passed === 1,
      })),
    );

    const image = typeof member.image === "string" && member.image.length > 0 ? member.image : null;

    learners.push({
      id: member.id,
      name: member.name,
      email: member.email,
      role: primaryRole(member.role),
      image,
      attemptCount: summary.attemptCount,
      lastFinishedAt: summary.lastFinishedAt,
      latestPassed: summary.latestPassed,
    });
  }

  return {
    group: { id: group.id, name: group.name },
    learners,
  };
}
