import { shuffle, type Rng } from "./random.js";

/** Per-question history of one child, derived from attempts. */
export interface QuestionStats {
  timesSeen: number;
  timesWrong: number;
  /** ISO timestamp of the last time the question was answered. */
  lastSeenAt?: string;
  lastWasWrong?: boolean;
  /** Question was part of the most recent quiz of this topic. */
  inLastQuiz?: boolean;
}

export interface QuizLengthProfile {
  minQuestions: number;
  maxQuestions: number;
}

/** Defaults agreed in ADR-010. */
export const PROFILE_YOUNG: QuizLengthProfile = { minQuestions: 5, maxQuestions: 8 };
export const PROFILE_OLDER: QuizLengthProfile = { minQuestions: 10, maxQuestions: 15 };

/**
 * Base rule from the reference app, then clamped by the child's profile:
 * < 8 questions: all; 8–15: ~70 % (min 6); 16+: ~60 % (min 10, max 15).
 */
export function quizLength(bankSize: number, profile: QuizLengthProfile): number {
  if (bankSize <= 0) return 0;
  let n: number;
  if (bankSize < 8) n = bankSize;
  else if (bankSize <= 15) n = Math.max(6, Math.round(bankSize * 0.7));
  else n = Math.min(15, Math.max(10, Math.round(bankSize * 0.6)));
  n = Math.min(n, profile.maxQuestions);
  n = Math.max(n, Math.min(profile.minQuestions, bankSize));
  return Math.min(n, bankSize);
}

const DAY_MS = 86_400_000;

/** Higher = more worth practising now. Pure, without randomness. */
export function priority(stats: QuestionStats | undefined, now: Date): number {
  if (!stats || stats.timesSeen === 0) return 2;
  const errorRate = stats.timesWrong / stats.timesSeen;
  const days = stats.lastSeenAt ? Math.max(0, (now.getTime() - Date.parse(stats.lastSeenAt)) / DAY_MS) : 30;
  return errorRate * 3 + (stats.lastWasWrong ? 2 : 0) + Math.min(days / 7, 2);
}

export interface SelectOptions {
  profile: QuizLengthProfile;
  rng: Rng;
  now?: Date;
  /** Share of questions that must not have been in the last quiz, if the bank allows. */
  freshShare?: number;
  /** Force an exact number of questions (e.g. "practise mistakes" mode). */
  count?: number;
}

/**
 * Pick question ids for a quiz.
 * - At least `freshShare` (40 %) of picks were not in the last quiz, when possible.
 * - Remaining picks prefer previously wrong, old and unseen questions.
 * - The returned order is random.
 */
export function selectQuestions(
  questionIds: readonly string[],
  stats: Readonly<Record<string, QuestionStats>>,
  opts: SelectOptions,
): string[] {
  const now = opts.now ?? new Date();
  const total = opts.count !== undefined ? Math.min(opts.count, questionIds.length) : quizLength(questionIds.length, opts.profile);
  if (total === 0) return [];

  // Small random jitter breaks ties without overriding real priorities.
  const scored = questionIds.map((id) => ({ id, score: priority(stats[id], now) + opts.rng() * 0.5 }));
  const byScore = (a: { score: number }, b: { score: number }) => b.score - a.score;

  const fresh = scored.filter((q) => !stats[q.id]?.inLastQuiz).sort(byScore);
  const repeated = scored.filter((q) => stats[q.id]?.inLastQuiz).sort(byScore);

  const freshTarget = Math.min(fresh.length, Math.ceil(total * (opts.freshShare ?? 0.4)));
  const picked = fresh.slice(0, freshTarget);
  const rest = [...fresh.slice(freshTarget), ...repeated].sort(byScore);
  picked.push(...rest.slice(0, total - picked.length));

  return shuffle(picked.map((q) => q.id), opts.rng);
}

/** Questions answered wrong at least once and not since corrected. */
export function mistakeIds(stats: Readonly<Record<string, QuestionStats>>): string[] {
  return Object.entries(stats)
    .filter(([, s]) => s.lastWasWrong)
    .map(([id]) => id);
}
