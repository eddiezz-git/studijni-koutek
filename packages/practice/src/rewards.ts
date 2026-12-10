export type RewardMode = "percent" | "per-correct";

export interface QuizScore {
  correct: number;
  total: number;
}

/**
 * Stars for a finished quiz (ADR-010).
 * - "percent" (older child): ≥ 90 % 3, 75–89 % 2, 50–74 % 1, otherwise 0.
 * - "per-correct" (younger child): one star per correct answer plus one for
 *   finishing; never zero for a finished quiz.
 */
export function starsFor(score: QuizScore, mode: RewardMode): number {
  if (score.total <= 0) return 0;
  if (mode === "per-correct") return score.correct + 1;
  const percent = (score.correct / score.total) * 100;
  if (percent >= 90) return 3;
  if (percent >= 75) return 2;
  if (percent >= 50) return 1;
  return 0;
}

/** Percentage rounded to whole numbers for display. Review answers are excluded from total by the caller. */
export function percentOf(score: QuizScore): number {
  return score.total > 0 ? Math.round((score.correct / score.total) * 100) : 0;
}
