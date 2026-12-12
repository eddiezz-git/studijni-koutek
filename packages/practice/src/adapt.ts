// Personalised practice (ADR-020): spaced repetition per skill, adaptive daily
// challenge and in-quiz adaptation. Pure functions, parameters in SPACING/ADAPT.
import { mastery, type MasteryEvent } from "./mastery.js";

/** Review intervals in days (default proposal, tune here). */
export const SPACING = {
  /** A wrong answer comes back after this many other questions in the same practice. */
  wrongAfterQuestions: 3,
  strongHelpDays: 1,
  independentDays: 3,
  repeatedDays: 7,
  againDays: 14,
  masteredDays: 30,
  /** After this many days away the challenge is short. */
  absenceDays: 4,
} as const;

export const ADAPT = {
  /** At most this many extra questions inserted into one practice. */
  maxInserted: 3,
  /** Wrong answers in one skill before the basics are checked. */
  wrongBeforeBasics: 2,
} as const;

const dayMs = 86_400_000;
const dayNum = (d: string) => Math.floor(Date.parse(`${d}T12:00:00Z`) / dayMs);
export const addDays = (d: string, n: number) => new Date((dayNum(d) + n) * dayMs + 12 * 3_600_000).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => dayNum(b) - dayNum(a);

/**
 * Next review day of a skill from its history (events oldest first).
 *  last wrong → today; correct with strong help or solution → +1;
 *  independent on 1 day → +3, on 2 days in a row of successes → +7, 3 → +14;
 *  mastered (level 4) → +30.
 */
export function skillDue(events: MasteryEvent[], level: number): string | null {
  const last = events[events.length - 1];
  if (!last) return null;
  if (last.o === "x") return last.d;
  if (last.h >= 2) return addDays(last.d, SPACING.strongHelpDays);
  if (level >= 4) return addDays(last.d, SPACING.masteredDays);
  // Distinct days at the end of the history with only successes.
  const days: string[] = [];
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]!;
    if (e.o === "x") break;
    if (!days.includes(e.d)) days.push(e.d);
  }
  const n = days.length;
  const interval = n >= 3 ? SPACING.againDays : n === 2 ? SPACING.repeatedDays : last.h === 0 ? SPACING.independentDays : SPACING.strongHelpDays;
  return addDays(last.d, interval);
}

export type SkillNeed = "problem" | "due" | "new" | "learning" | "fine";

export interface SkillView {
  id: string;
  title: string;
  events: MasteryEvent[];
  level: number;
  peak: number;
}

/** What a skill needs today (for the challenge and the parent). */
export function skillNeed(s: SkillView | undefined, today: string): SkillNeed {
  if (!s || s.events.length === 0) return "new";
  const st = mastery(s.events, { level: s.level, peak: s.peak });
  if (st.needsRefresh || st.repeatedMistake || (!st.fewData && st.rate < 0.5)) return "problem";
  const due = skillDue(s.events, s.level);
  if (due && due <= today) return s.peak >= 3 ? "due" : "learning";
  return s.level >= 3 ? "fine" : "learning";
}

export interface PlanQuestion {
  id: string;
  skillId?: string;
  difficulty?: number;
  diagnostic?: boolean;
  variantOf?: string;
}

export type ChallengeReason =
  | { kind: "parent" }
  | { kind: "exam"; days: number; skill?: string }
  | { kind: "problem"; skill: string }
  | { kind: "review"; skill: string }
  | { kind: "new"; skill?: string }
  | { kind: "back" }
  | { kind: "practice" };

export interface ChallengePlan {
  questionIds: string[];
  reason: ChallengeReason;
}

/**
 * Compose a short daily challenge inside one topic:
 * 1 easier warm-up, 2 from current work (parent focus / exam / new), 2 from problem
 * skills, 1 from an earlier mastered skill due for review. Shorter when there is
 * not enough material or when the child comes back after a pause.
 */
export function composeChallenge(
  questions: PlanQuestion[],
  skills: Map<string, SkillView>,
  opts: { size: number; today: string; examInDays: number | null; byParent: boolean; lastActive?: string | null; recentlyAsked?: Set<string>; rng?: () => number },
): ChallengePlan {
  const rng = opts.rng ?? Math.random;
  const back = opts.lastActive ? daysBetween(opts.lastActive, opts.today) >= SPACING.absenceDays : false;
  const size = Math.max(1, Math.min(back ? Math.min(opts.size, 3) : opts.size, questions.length));
  const need = new Map<string, SkillNeed>();
  for (const q of questions) if (q.skillId && !need.has(q.skillId)) need.set(q.skillId, skillNeed(skills.get(q.skillId), opts.today));
  const shuffle = <T,>(a: T[]) => a.map((x) => [rng(), x] as const).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
  const fresh = (q: PlanQuestion) => !opts.recentlyAsked?.has(q.id);
  const pool = shuffle(questions).sort((a, b) => Number(fresh(b)) - Number(fresh(a)));
  const of = (n: SkillNeed) => pool.filter((q) => q.skillId && need.get(q.skillId) === n);
  const picked: PlanQuestion[] = [];
  const take = (list: PlanQuestion[], n: number) => {
    for (const q of list) {
      if (n <= 0 || picked.length >= size) break;
      if (picked.some((p) => p.id === q.id)) continue;
      picked.push(q);
      n--;
    }
  };
  const problem = of("problem");
  const due = of("due");
  const fresh_ = [...of("new"), ...of("learning")];
  // Warm-up: an easier question from a skill that goes well.
  const easy = [...of("fine"), ...due, ...fresh_].filter((q) => (q.difficulty ?? 2) <= 1);
  take(easy, 1);
  take(fresh_, 2);
  take(problem.sort((a, b) => (a.difficulty ?? 2) - (b.difficulty ?? 2)), 2);
  take(due, 1);
  take(pool, size); // fill up (also topics without skills)

  const title = (id?: string) => (id ? skills.get(id)?.title ?? id : undefined);
  const firstProblem = problem.find((q) => picked.includes(q));
  const firstDue = due.find((q) => picked.includes(q));
  let reason: ChallengeReason;
  if (opts.byParent) reason = { kind: "parent" };
  else if (back) reason = { kind: "back" };
  else if (opts.examInDays !== null && opts.examInDays <= 7) reason = { kind: "exam", days: opts.examInDays, skill: title(firstProblem?.skillId ?? (picked[1] ?? picked[0])?.skillId) };
  else if (firstProblem) reason = { kind: "problem", skill: title(firstProblem.skillId)! };
  else if (firstDue) reason = { kind: "review", skill: title(firstDue.skillId)! };
  else if (picked.some((q) => q.skillId && need.get(q.skillId) === "new")) reason = { kind: "new", skill: title(picked.find((q) => need.get(q.skillId ?? "") === "new")?.skillId) };
  else reason = { kind: "practice" };
  // Warm-up first, harder questions in the middle, end with something manageable.
  const [warm, ...rest] = picked;
  const sorted = rest.sort((a, b) => (a.difficulty ?? 2) - (b.difficulty ?? 2));
  const mid = sorted.length > 2 ? [...sorted.slice(1), sorted[0]!] : sorted;
  return { questionIds: [warm, ...mid].filter(Boolean).map((q) => q!.id), reason };
}

/** Child-facing text for the reason of the challenge. */
export function reasonText(r: ChallengeReason): string {
  switch (r.kind) {
    case "parent": return "Tohle ti připravil rodič.";
    case "exam": return r.days <= 0 ? `Dnes tě čeká písemka.${r.skill ? ` Zopakujeme si: ${r.skill}.` : ""}` : `Za ${r.days} ${r.days === 1 ? "den" : r.days <= 4 ? "dny" : "dní"} tě čeká písemka.${r.skill ? ` Zopakujeme si: ${r.skill}.` : ""}`;
    case "problem": return `Minule nám nešlo: ${r.skill}. Zkusíme to znovu po menších krocích.`;
    case "review": return `Dnes si připomeneme něco, co už umíš: ${r.skill}.`;
    case "new": return r.skill ? `Vyzkoušíme něco nového: ${r.skill}.` : "Vyzkoušíme něco nového.";
    case "back": return "Vítej zpátky! Dáme si něco krátkého.";
    case "practice": return "Krátký trénink na dnešek.";
  }
}

export interface AnswerInfo {
  questionId: string;
  skillId?: string;
  correct: boolean;
  hintLevel: number;
  /** Skill named by a matched typical mistake, if any. */
  mistakeSkill?: string;
}

export interface Insertion {
  /** Question ids to insert, in order. */
  ids: string[];
  /** Where: "next" right after the current question, or after N more. */
  at: "next" | number;
  message: string;
  kind: "variant" | "basics" | "retry";
}

/**
 * Decide what to insert after an answer in learning mode.
 *  - strong help, solution or wrong → a similar question of the same skill next;
 *  - repeated errors in a skill (or a mistake pointing to a basic skill) → up to 2
 *    questions of a prerequisite present in the topic, then the original again;
 *  - wrong without a similar question → the same question again after a few others.
 */
export function adaptAfterAnswer(
  a: AnswerInfo,
  ctx: {
    questions: PlanQuestion[];
    used: Set<string>;
    history: AnswerInfo[];
    inserted: number;
    prerequisites: (skillId: string) => string[];
    retried: Set<string>;
    basicsDone: Set<string>;
  },
): Insertion | null {
  if (ctx.inserted >= ADAPT.maxInserted) return null;
  const free = (q: PlanQuestion) => !ctx.used.has(q.id);
  const cur = ctx.questions.find((q) => q.id === a.questionId);
  const curK = cur?.difficulty ?? 2;
  if (a.skillId) {
    const wrongInSkill = ctx.history.filter((h) => h.skillId === a.skillId && !h.correct).length + (a.correct ? 0 : 1);
    const basic = a.mistakeSkill && a.mistakeSkill !== a.skillId ? [a.mistakeSkill] : wrongInSkill >= ADAPT.wrongBeforeBasics ? ctx.prerequisites(a.skillId) : [];
    if (!a.correct && basic.length && !ctx.basicsDone.has(a.skillId)) {
      const base = ctx.questions
        .filter((q) => q.skillId && basic.includes(q.skillId) && free(q))
        .sort((p, q) => Number(!!q.diagnostic) - Number(!!p.diagnostic) || (p.difficulty ?? 2) - (q.difficulty ?? 2))
        .slice(0, Math.min(2, ADAPT.maxInserted - ctx.inserted));
      if (base.length) {
        // The way back to the original question is always added: that is the point of the detour.
        return { ids: [...base.map((q) => q.id), a.questionId], at: "next", kind: "basics", message: base.length === 1 ? "Zkusíme si nejdřív jeden jednodušší příklad. Potom se sem vrátíme." : "Zkusíme si nejdřív dva jednodušší příklady. Potom se sem vrátíme." };
      }
    }
    if (!a.correct || a.hintLevel >= 2) {
      const similar = ctx.questions
        .filter((q) => q.skillId === a.skillId && q.id !== a.questionId && free(q) && !q.diagnostic)
        .sort((p, q) => {
          const rel = (x: PlanQuestion) => (x.variantOf === a.questionId || cur?.variantOf === x.id || (cur?.variantOf && x.variantOf === cur.variantOf) ? 0 : 1);
          return rel(p) - rel(q) || Math.abs((p.difficulty ?? 2) - curK) - Math.abs((q.difficulty ?? 2) - curK);
        })[0];
      if (similar) return { ids: [similar.id], at: "next", kind: "variant", message: "Teď to zkus na podobném příkladu." };
    }
  }
  if (!a.correct && !ctx.retried.has(a.questionId)) {
    return { ids: [a.questionId], at: SPACING.wrongAfterQuestions, kind: "retry", message: "Tuhle otázku si zkusíme ještě jednou." };
  }
  return null;
}

/**
 * Adaptive difficulty: reorder the remaining questions of a skill.
 * Two independent successes in a row → a harder one comes first; an error → an easier one.
 */
export function reorderRemaining(remaining: PlanQuestion[], skillId: string | undefined, recent: AnswerInfo[]): PlanQuestion[] {
  if (!skillId) return remaining;
  const mine = recent.filter((h) => h.skillId === skillId);
  const last2 = mine.slice(-2);
  const up = last2.length === 2 && last2.every((h) => h.correct && h.hintLevel === 0);
  const down = mine.length > 0 && !mine[mine.length - 1]!.correct;
  if (!up && !down) return remaining;
  const idx = remaining.map((q, i) => (q.skillId === skillId ? i : -1)).filter((i) => i >= 0);
  if (idx.length < 2) return remaining;
  const group = idx.map((i) => remaining[i]!).sort((a, b) => (up ? (b.difficulty ?? 2) - (a.difficulty ?? 2) : (a.difficulty ?? 2) - (b.difficulty ?? 2)));
  const out = [...remaining];
  idx.forEach((i, k) => (out[i] = group[k]!));
  return out;
}
