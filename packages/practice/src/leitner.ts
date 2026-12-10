/** Leitner boxes for flashcards: 5 boxes, review intervals in days. */
export const LEITNER_INTERVALS_DAYS = [1, 2, 4, 8, 16] as const;
export const LEITNER_MAX_BOX = LEITNER_INTERVALS_DAYS.length;

export interface CardState {
  /** 1 = new or forgotten, 5 = well known. */
  box: number;
  /** ISO timestamp of the last review. */
  lastReviewedAt?: string;
}

export function reviewCard(state: CardState, knewIt: boolean, now: Date): CardState {
  const box = knewIt ? Math.min(state.box + 1, LEITNER_MAX_BOX) : 1;
  return { box, lastReviewedAt: now.toISOString() };
}

export function dueAt(state: CardState): Date | undefined {
  if (!state.lastReviewedAt) return undefined; // never reviewed = due now
  const days = LEITNER_INTERVALS_DAYS[Math.min(Math.max(state.box, 1), LEITNER_MAX_BOX) - 1]!;
  return new Date(Date.parse(state.lastReviewedAt) + days * 86_400_000);
}

export function isDue(state: CardState | undefined, now: Date): boolean {
  if (!state) return true;
  const due = dueAt(state);
  return !due || due.getTime() <= now.getTime();
}

/** A card counts as mastered in the top box. */
export function isMastered(state: CardState | undefined): boolean {
  return (state?.box ?? 0) >= LEITNER_MAX_BOX;
}
