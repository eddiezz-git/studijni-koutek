import type { GradeResult, Response } from "@sk/grading";
import { gradeQuestion } from "@sk/grading";
import {
  PROFILE_OLDER,
  arrangeOptions,
  mistakeIds,
  percentOf,
  selectQuestions,
  starsFor,
  type QuestionStats,
  type Rng,
} from "@sk/practice";
import type { AttemptAnswer, AttemptMode, ProgressDoc, Question, RewardMode } from "@sk/schema";

export interface QuizItem {
  question: Question;
  /** Option order shown to the child (choice questions only). */
  optionOrder?: string[];
}

export interface QuizPlan {
  mode: AttemptMode;
  items: QuizItem[];
}

export function statsFromProgress(progress: ProgressDoc | null): Record<string, QuestionStats> {
  const out: Record<string, QuestionStats> = {};
  if (!progress) return out;
  for (const [id, p] of Object.entries(progress.questions ?? {})) {
    out[id] = {
      timesSeen: p.seen,
      timesWrong: p.wrong,
      lastSeenAt: p.lastSeenAt,
      lastWasWrong: p.lastWasWrong,
      inLastQuiz: progress.lastQuizIds?.includes(id),
    };
  }
  return out;
}

export function buildQuiz(
  questions: Question[],
  progress: ProgressDoc | null,
  mode: AttemptMode,
  limits: { min: number; max: number } = { min: PROFILE_OLDER.minQuestions, max: PROFILE_OLDER.maxQuestions },
  rng: Rng = Math.random,
  now = new Date(),
): QuizPlan {
  const stats = statsFromProgress(progress);
  const byId = new Map(questions.map((q) => [q.id, q]));
  const profile = { minQuestions: limits.min, maxQuestions: limits.max };
  let ids: string[];
  if (mode === "mistakes") {
    const wrong = mistakeIds(stats).filter((id) => byId.has(id));
    ids = selectQuestions(wrong, stats, { profile, rng, now, count: Math.min(wrong.length, limits.max) });
  } else {
    ids = selectQuestions([...byId.keys()], stats, { profile, rng, now });
  }
  const positions: number[] = [];
  const items = ids.map((id): QuizItem => {
    const question = byId.get(id)!;
    if (question.type === "single-choice" || question.type === "multi-choice") {
      const arranged = arrangeOptions(question.options, question.answer.correct, rng, positions);
      if (arranged.correctPositions.length === 1) positions.push(arranged.correctPositions[0]!);
      return { question, optionOrder: arranged.options.map((o) => o.id) };
    }
    return { question };
  });
  return { mode, items };
}

/** Correct answer as plain text (stored in the attempt snapshot). */
export function expectedText(q: Question): string {
  switch (q.type) {
    case "single-choice":
    case "multi-choice":
      return q.options.filter((o) => q.answer.correct.includes(o.id)).map((o) => o.text).join(", ");
    case "true-false":
      return q.answer.correct ? "pravda" : "nepravda";
    case "text-knowledge":
    case "text-spelling":
      return q.answer.accepted[0] ?? "";
    case "numeric":
      return q.answer.value;
    case "quantity":
      return `${q.answer.value} ${q.answer.unit}`;
    case "open":
      return q.answer.sample ?? "";
  }
}

export function responseText(q: Question, r: Response): string {
  if (r.kind === "boolean") return r.value ? "pravda" : "nepravda";
  if (r.kind === "text") return r.value.trim();
  if (q.type === "single-choice" || q.type === "multi-choice") {
    return q.options.filter((o) => r.selected.includes(o.id)).map((o) => o.text).join(", ");
  }
  return r.selected.join(", ");
}

export function gradeItem(item: QuizItem, response: Response, hintLevel: number | boolean = 0): { answer: AttemptAnswer; result: GradeResult; mistake?: string; mistakeSkill?: string } {
  const q = item.question;
  const result = gradeQuestion(q, response);
  const level = typeof hintLevel === "boolean" ? (hintLevel ? 1 : 0) : hintLevel;
  const text = responseText(q, response);
  const matched = result.outcome === "incorrect" ? matchMistake(q, text) : undefined;
  const mistake = matched?.feedback;
  return {
    result,
    answer: {
      questionId: q.id,
      rev: q.rev,
      type: q.type,
      prompt: q.prompt,
      response: text,
      expected: expectedText(q),
      outcome: result.outcome,
      ...(result.reason ? { reason: result.reason } : {}),
      ...(level > 0 ? { hintUsed: true, hintLevel: level } : {}),
      ...(q.skillId ? { skillId: q.skillId } : {}),
    },
    ...(mistake ? { mistake } : {}),
    ...(matched?.skillId ? { mistakeSkill: matched.skillId } : {}),
  };
}

/** Stepped hints of a question: `hints`, or the legacy single `hint` (ADR-019). */
export function hintSteps(q: { hints?: string[]; hint?: string }): string[] {
  return q.hints?.length ? q.hints : q.hint ? [q.hint] : [];
}

const norm = (s: string) => s.normalize("NFC").toLowerCase().replace(/\s+/g, "").replace(",", ".");

/** Targeted explanation when the wrong answer is a known typical mistake. */
export function matchMistake(q: { mistakes?: { answer: string; feedback: string; skillId?: string }[] }, response: string): { feedback: string; skillId?: string } | undefined {
  const r = norm(response);
  return q.mistakes?.find((m) => norm(m.answer) === r);
}
export function mistakeFeedback(q: { mistakes?: { answer: string; feedback: string }[] }, response: string): string | undefined {
  return matchMistake(q, response)?.feedback;
}

/** Quiz items for given question ids in this order (options arranged as usual). */
export function itemsFor(questions: Question[], ids: string[], rng: Rng = Math.random): QuizItem[] {
  const byId = new Map(questions.map((q) => [q.id, q]));
  const positions: number[] = [];
  return ids.filter((id) => byId.has(id)).map((id): QuizItem => {
    const question = byId.get(id)!;
    if (question.type === "single-choice" || question.type === "multi-choice") {
      const arranged = arrangeOptions(question.options, question.answer.correct, rng, positions);
      if (arranged.correctPositions.length === 1) positions.push(arranged.correctPositions[0]!);
      return { question, optionOrder: arranged.options.map((o) => o.id) };
    }
    return { question };
  });
}

export interface QuizSummary {
  correct: number;
  total: number;
  /** Answers waiting for the parent; excluded from percent and stars. */
  review: number;
  percent: number;
  stars: number;
}

export function summarize(answers: AttemptAnswer[], mode: RewardMode): QuizSummary {
  const correct = answers.filter((a) => a.outcome === "correct").length;
  const review = answers.filter((a) => a.outcome === "review").length;
  const gradable = answers.length - review;
  return {
    correct,
    total: answers.length,
    review,
    percent: percentOf({ correct, total: gradable }),
    stars: gradable > 0 ? starsFor({ correct, total: gradable }, mode) : 0,
  };
}

/** New progress document after a finished quiz (pure). */
export function applyAttempt(
  progress: ProgressDoc | null,
  studentId: string,
  answers: AttemptAnswer[],
  percent: number,
  now: Date,
): ProgressDoc {
  const questions = { ...(progress?.questions ?? {}) };
  for (const a of answers) {
    if (a.outcome === "review") continue;
    const prev = questions[a.questionId] ?? { seen: 0, wrong: 0 };
    const wrong = a.outcome === "incorrect";
    questions[a.questionId] = {
      seen: prev.seen + 1,
      wrong: prev.wrong + (wrong ? 1 : 0),
      lastSeenAt: now.toISOString(),
      lastWasWrong: wrong,
    };
  }
  return {
    studentId,
    questions,
    lastQuizIds: answers.map((a) => a.questionId),
    cards: progress?.cards ?? {},
    bestPercent: Math.max(progress?.bestPercent ?? 0, percent),
    attempts: (progress?.attempts ?? 0) + 1,
    updatedAt: now.toISOString(),
  };
}

export const REASON_TEXT: Record<string, string> = {
  diacritics: "Pozor na háčky a čárky.",
  case: "Pozor na velká a malá písmena.",
  punctuation: "Pozor na interpunkci.",
  format: "Hodnota sedí, ale je potřeba jiný zápis.",
  "missing-unit": "Chybí jednotka.",
  unit: "Jednotka nepatří k této veličině.",
  "unit-not-allowed": "Použij jednotku ze zadání.",
  "not-a-number": "Tohle není číslo.",
  empty: "Odpověď chybí.",
};
