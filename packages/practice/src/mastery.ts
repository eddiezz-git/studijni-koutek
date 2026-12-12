// Mastery levels of a skill (ADR-019). Pure and deterministic: the level is
// recomputed from the evidence each time, so the rules are easy to inspect.

export interface MasteryEvent {
  /** Question key (topic/question). */
  q: string;
  /** Local day YYYY-MM-DD. */
  d: string;
  o: "c" | "x";
  /** Hint step 0–4 (4 = full solution shown). */
  h: number;
  /** Difficulty 1–5. */
  k?: number;
}

export type Support = "independent" | "light" | "strong" | "solution" | "notYet";

/** How the answer was reached, for the child and the parent. */
export function supportOf(correct: boolean, hintLevel: number): Support {
  if (!correct) return "notYet";
  if (hintLevel <= 0) return "independent";
  if (hintLevel === 1) return "light";
  if (hintLevel <= 3) return "strong";
  return "solution";
}

export const SUPPORT_TEXT: Record<Support, string> = {
  independent: "Správně samostatně",
  light: "Správně s malou nápovědou",
  strong: "Správně s výraznou pomocí",
  solution: "Vyřešeno po zobrazení postupu",
  notYet: "Zatím nezvládnuto",
};

/** Credit of one answer: independent work counts most, a hint never makes it negative. */
export function credit(e: Pick<MasteryEvent, "o" | "h">): number {
  if (e.o !== "c") return 0;
  return [1, 0.7, 0.5, 0.5, 0.15][Math.min(Math.max(e.h, 0), 4)]!;
}

export const MASTERY = {
  /** Fewer answers than this = "Zatím málo údajů". */
  minAnswers: 3,
  /** Window of recent answers for the success rate. */
  window: 8,
  grow: { rate: 0.45, distinct: 2 },
  can: { rate: 0.75, distinctIndependent: 3, days: 2 },
  mastered: { rate: 0.8, distinctIndependent: 5, days: 3, gapDays: 5 },
  /** A level once reached is kept down to this lower rate (one error must not drop it). */
  keepRate: { 2: 0.4, 3: 0.6, 4: 0.7 } as Record<number, number>,
  /** Kept events per skill. */
  maxEvents: 60,
} as const;

export const LEVELS = [
  { level: 0, icon: "🌰", name: "Semínko", text: "zatím nevyzkoušeno" },
  { level: 1, icon: "🌱", name: "Klíčím", text: "první pokusy" },
  { level: 2, icon: "🌿", name: "Rostu", text: "zvládám základy" },
  { level: 3, icon: "🌳", name: "Umím", text: "zvládám samostatně" },
  { level: 4, icon: "🌸", name: "Mám zvládnuto", text: "potvrzené dlouhodobé zvládnutí" },
] as const;

export interface MasteryState {
  level: number;
  /** Highest level ever reached (for the plant, never shrinks). */
  peak: number;
  /** Too little evidence to say more than "first tries". */
  fewData: boolean;
  /** Was mastered (peak ≥ 3) and recent answers show errors: suggest a refresh. */
  needsRefresh: boolean;
  /** Weighted success of the recent window, 0–1. */
  rate: number;
  distinctIndependent: number;
  independentDays: number;
  /** Same question answered wrong at least twice in the window. */
  repeatedMistake: boolean;
}

const dayMs = 86_400_000;
const dayNum = (d: string) => Math.floor(Date.parse(`${d}T12:00:00Z`) / dayMs);

/**
 * Level from evidence (events oldest first).
 *  1 Klíčím: any answer.
 *  2 Rostu: ≥3 answers, recent rate ≥ 0.45, ≥2 different questions correct.
 *  3 Umím: recent rate ≥ 0.75, ≥3 different questions correct without hints, on ≥2 days.
 *  4 Mám zvládnuto: rate ≥ 0.8, ≥5 different questions without hints, on ≥3 days,
 *    and an independent success at least 5 days after the first one (spaced recall),
 *    including a question of difficulty ≥ 2 when difficulties are known.
 * The same question repeated never reaches 3 or 4 (distinct questions and days count).
 * One error lowers the level by at most one step below the previous level.
 */
export function mastery(events: MasteryEvent[], previous?: { level: number; peak: number }): MasteryState {
  const prevLevel = previous?.level ?? 0;
  const prevPeak = previous?.peak ?? 0;
  if (events.length === 0) {
    return { level: prevLevel, peak: prevPeak, fewData: true, needsRefresh: false, rate: 0, distinctIndependent: 0, independentDays: 0, repeatedMistake: false };
  }
  const recent = events.slice(-MASTERY.window);
  // Later answers weigh more (1, 1.15, 1.3, …) so improvement shows quickly.
  let sum = 0, weight = 0;
  recent.forEach((e, i) => { const w = 1 + i * 0.15; sum += credit(e) * w; weight += w; });
  const rate = weight ? sum / weight : 0;
  const correctQs = new Set(events.filter((e) => e.o === "c").map((e) => e.q));
  const indep = events.filter((e) => e.o === "c" && e.h === 0);
  const indepQs = new Set(indep.map((e) => e.q));
  const indepDays = [...new Set(indep.map((e) => e.d))].sort();
  const gap = indepDays.length >= 2 ? dayNum(indepDays[indepDays.length - 1]!) - dayNum(indepDays[0]!) : 0;
  const knownK = events.some((e) => e.k !== undefined);
  const hardEnough = !knownK || indep.some((e) => (e.k ?? 2) >= 2);
  const wrongBy = new Map<string, number>();
  recent.filter((e) => e.o === "x").forEach((e) => wrongBy.set(e.q, (wrongBy.get(e.q) ?? 0) + 1));
  const repeatedMistake = [...wrongBy.values()].some((n) => n >= 2);

  const need = (lvl: number, enter: number) => (prevLevel >= lvl ? Math.min(enter, MASTERY.keepRate[lvl]!) : enter);
  let computed = 1;
  const fewData = events.length < MASTERY.minAnswers;
  if (!fewData && rate >= need(2, MASTERY.grow.rate) && correctQs.size >= MASTERY.grow.distinct) computed = 2;
  if (computed >= 2 && rate >= need(3, MASTERY.can.rate) && indepQs.size >= MASTERY.can.distinctIndependent && indepDays.length >= MASTERY.can.days) computed = 3;
  const m = MASTERY.mastered;
  if (computed >= 3 && rate >= need(4, m.rate) && indepQs.size >= m.distinctIndependent && indepDays.length >= m.days && gap >= m.gapDays && hardEnough && (prevLevel >= 4 || !repeatedMistake)) computed = 4;

  // Gentle drop: never more than one step below the previous level at once.
  const level = computed >= prevLevel ? computed : Math.max(computed, prevLevel - 1);
  const peak = Math.max(prevPeak, level);
  const last3 = events.slice(-3);
  const needsRefresh = peak >= 3 && last3.filter((e) => e.o === "x").length >= 2;
  return { level, peak, fewData, needsRefresh, rate, distinctIndependent: indepQs.size, independentDays: indepDays.length, repeatedMistake };
}

/** Add events of a finished quiz and trim history. */
export function appendEvents(events: MasteryEvent[], add: MasteryEvent[]): MasteryEvent[] {
  return [...events, ...add].slice(-MASTERY.maxEvents);
}
