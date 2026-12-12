import { quizLength } from "@sk/practice";
import type { ProgressDoc, StudentFocus } from "@sk/schema";
import type { Topic } from "../../data/repo";
import { isUpcoming } from "../../ui/dates";

export interface Recommendation {
  topic: Topic;
  /** Questions to repeat in "Opravit chyby" (lastWasWrong, still in the topic). */
  mistakes: number;
  /** Days to the written test, only for an upcoming one. */
  examInDays: number | null;
  mode: "mistakes" | "learn";
  /** Prepared by the parent (focus) rather than chosen automatically. */
  byParent: boolean;
}

export function mistakesIn(topic: Topic, progress?: ProgressDoc | null): number {
  const ids = new Set(topic.questions.map((q) => q.id));
  return Object.entries(progress?.questions ?? {}).filter(([id, q]) => q.lastWasWrong && ids.has(id)).length;
}

export function daysUntil(date?: string): number | null {
  if (!date || !isUpcoming(date)) return null;
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  return Math.round((new Date(`${date}T12:00:00`).getTime() - today.getTime()) / 86_400_000);
}

/** "dnes", "zítra", "za 3 dny", "za 7 dní". */
export function inDaysText(days: number): string {
  if (days === 0) return "dnes";
  if (days === 1) return "zítra";
  return days <= 4 ? `za ${days} dny` : `za ${days} dní`;
}

/**
 * What the child should practise first: the parent's prepared revision; otherwise
 * the nearest written test with mistakes, any topic with mistakes, the nearest
 * written test, and finally the most recently added topic.
 */
export function recommend(topics: Topic[], progress: Record<string, ProgressDoc>, focus?: StudentFocus | null): Recommendation | null {
  if (!topics.length) return null;
  const info = topics.map((t) => ({ t, m: mistakesIn(t, progress[t.id]), d: daysUntil(t.examRef?.date) }));
  const make = (x: (typeof info)[number], byParent = false, mode?: "mistakes" | "learn"): Recommendation => ({
    topic: x.t,
    mistakes: x.m,
    examInDays: x.d,
    mode: mode === "learn" || x.m === 0 ? "learn" : "mistakes",
    byParent,
  });
  const active = activeFocus(focus);
  if (active) {
    const f = info.find((x) => x.t.id === active.topicId);
    if (f) return make(f, true, active.mode);
  }
  const exams = info.filter((x) => x.d !== null).sort((a, b) => a.d! - b.d!);
  const pick = exams.find((x) => x.m > 0) ?? [...info].filter((x) => x.m > 0).sort((a, b) => b.m - a.m)[0] ?? exams[0] ?? info[0]!;
  return make(pick);
}

/** Real number of questions per mode, as QuizPage builds them. */
export function quizCounts(topic: Topic, progress: ProgressDoc | null | undefined, limits: { min: number; max: number }): { learn: number; test: number; mistakes: number } {
  const n = quizLength(topic.questions.length, { minQuestions: limits.min, maxQuestions: limits.max });
  return { learn: n, test: n, mistakes: Math.min(mistakesIn(topic, progress), limits.max) };
}

/** Quiz limits of a child profile (same defaults as QuizPage). */
export function quizLimits(profile: { quiz?: { min: number; max: number } } | null | undefined, young: boolean): { min: number; max: number } {
  return profile?.quiz ?? (young ? { min: 5, max: 8 } : { min: 10, max: 15 });
}

/** A parent's focus older than two weeks is ignored. */
export function activeFocus(focus?: StudentFocus | null): StudentFocus | null {
  if (!focus) return null;
  return Date.now() - Date.parse(focus.setAt) <= 14 * 86_400_000 ? focus : null;
}
