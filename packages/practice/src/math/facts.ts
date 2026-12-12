// Long-term evidence of math facts (ADR-023). One compact document per child.
import { addDays, daysBetween } from "../adapt.js";
import type { Rng } from "../random.js";
import type { MathCategory, MathSettings, MathTask } from "./generate.js";

export interface FactState {
  /** attempts, correct, wrong, with hint */
  a: number; c: number; w: number; h: number;
  /** Last results oldest first: "c" independent correct, "h" correct with help, "x" wrong (max 8). */
  r: string;
  /** Days with an independent success (max 6, sorted). */
  d: string[];
  /** Last wrong answers (max 3). */
  wa: string[];
  /** Average solving time in ms (independent answers). */
  t?: number;
  last: string;
  lvl: number;
  peak: number;
}

export interface MathSession {
  at: string;
  mode: MathMode;
  categories: MathCategory[];
  total: number;
  correct: number;
  independent: number;
  /** Timed mode: seconds. */
  secs?: number;
}

export interface MathState {
  facts: Record<string, FactState>;
  /** Last 40 sessions, oldest first. */
  sessions: MathSession[];
  /** Timed records: key "secs|categories" → correct answers. */
  records: Record<string, number>;
  /** Earned badges id → day. */
  badges: Record<string, string>;
  /** Total previously wrong facts answered correctly later (for "Opravář chyb"). */
  fixes: number;
  settings?: MathSettings;
  updatedAt?: string;
}

export type MathMode = "learn" | "practice" | "test" | "timed" | "fix" | "smart";

export const emptyMathState = (): MathState => ({ facts: {}, sessions: [], records: {}, badges: {}, fixes: 0 });

export const FACT_LEVELS = [
  { lvl: 0, name: "zatím nevyzkoušeno", color: "gray", icon: "·" },
  { lvl: 1, name: "ještě trénuji", color: "orange", icon: "○" },
  { lvl: 2, name: "potřebuji upevnit", color: "yellow", icon: "◐" },
  { lvl: 3, name: "zvládám samostatně", color: "green", icon: "●" },
  { lvl: 4, name: "dlouhodobě zvládnuto", color: "darkgreen", icon: "★" },
] as const;

/**
 * Level of one fact.
 *  1 any attempt; 2 at least 2 correct and the last answer correct;
 *  3 last 3 answers correct, ≥3 independent successes on ≥2 days;
 *  4 independent successes on ≥3 days spanning ≥7 days and the last 4 correct.
 * Speed is never used. A single error drops by one level at most.
 */
export function factLevel(f: Omit<FactState, "lvl" | "peak">, prev = 0): number {
  if (f.a === 0) return 0;
  const last4 = f.r.slice(-4);
  const last3 = f.r.slice(-3);
  const ind = (f.r.match(/c/g) ?? []).length;
  let lvl = 1;
  if (f.c >= 2 && !f.r.endsWith("x")) lvl = 2;
  if (lvl === 2 && last3.length === 3 && !last3.includes("x") && ind >= 3 && f.d.length >= 2) lvl = 3;
  if (lvl === 3 && f.d.length >= 3 && daysBetween(f.d[0]!, f.d[f.d.length - 1]!) >= 7 && last4.length === 4 && !last4.includes("x")) lvl = 4;
  return lvl >= prev ? lvl : Math.max(lvl, prev - 1);
}

/** Next review day: wrong → today, help → +1, then 3/7/14/30 by level. */
export function factDue(f: FactState): string {
  const lastR = f.r.slice(-1);
  if (lastR === "x") return f.last;
  if (lastR === "h") return addDays(f.last, 1);
  return addDays(f.last, [1, 1, 3, 7, 30][f.lvl] ?? 3);
}

export interface Recorded {
  fact: string;
  correct: boolean;
  /** Hint step used (0 = independent). */
  hint: number;
  ms?: number;
  given?: string;
}

/** Apply answers of a session (pure). Returns the new state and what changed. */
export function recordAnswers(state: MathState, answers: Recorded[], day: string): { state: MathState; newlyMastered: string[]; fixed: string[] } {
  const facts = { ...state.facts };
  const before = new Map(Object.entries(state.facts).map(([k, v]) => [k, v.lvl]));
  const fixed = new Set<string>();
  for (const x of answers) {
    const p = facts[x.fact] ?? { a: 0, c: 0, w: 0, h: 0, r: "", d: [], wa: [], last: day, lvl: 0, peak: 0 };
    const ind = x.correct && x.hint === 0;
    if (x.correct && (p.w > 0 && p.r.endsWith("x"))) fixed.add(x.fact);
    const n: FactState = {
      a: p.a + 1, c: p.c + (x.correct ? 1 : 0), w: p.w + (x.correct ? 0 : 1), h: p.h + (x.hint > 0 ? 1 : 0),
      r: (p.r + (x.correct ? (x.hint > 0 ? "h" : "c") : "x")).slice(-8),
      d: ind && !p.d.includes(day) ? [...p.d, day].sort().slice(-6) : p.d,
      wa: !x.correct && x.given ? [...p.wa, x.given].slice(-3) : p.wa,
      ...(ind && x.ms ? { t: Math.round(p.t ? p.t * 0.7 + x.ms * 0.3 : x.ms) } : p.t ? { t: p.t } : {}),
      last: day, lvl: 0, peak: p.peak,
    };
    n.lvl = factLevel(n, p.lvl);
    n.peak = Math.max(n.peak, n.lvl);
    facts[x.fact] = n;
  }
  const newlyMastered = Object.entries(facts).filter(([k, v]) => v.lvl >= 3 && (before.get(k) ?? 0) < 3).map(([k]) => k);
  return { state: { ...state, facts, fixes: state.fixes + fixed.size }, newlyMastered, fixed: [...fixed] };
}

/** Facts of the small table (both orders), for the map and badges. */
export const smallMulFacts = () => Array.from({ length: 100 }, (_, i) => `m${Math.floor(i / 10) + 1}x${(i % 10) + 1}`);
export const smallDivFacts = () => Array.from({ length: 100 }, (_, i) => { const a = Math.floor(i / 10) + 1, q = (i % 10) + 1; return `d${a * q}:${a}`; });
export const bigMulFacts = (upTo: 10 | 20 = 10) => Array.from({ length: 10 * upTo }, (_, i) => `m${Math.floor(i / upTo) + 11}x${(i % upTo) + 1}`);

/** 7 × 8 and 8 × 7 are the same knowledge for the map; the stored fact keeps the asked order. */
export function combinedMul(state: MathState, a: number, b: number): FactState | undefined {
  const x = state.facts[`m${a}x${b}`], y = state.facts[`m${b}x${a}`];
  if (!x) return y;
  if (!y || x === y) return x;
  return x.lvl >= y.lvl ? x : y;
}

/** Level of a whole table n (for its tree): share of facts n×1..10 at level ≥3, and their average. */
export function tableLevel(state: MathState, n: number): { mastered: number; tried: number; level: number } {
  const fs = Array.from({ length: 10 }, (_, i) => combinedMul(state, n, i + 1));
  const tried = fs.filter(Boolean).length;
  const mastered = fs.filter((f) => f && f.lvl >= 3).length;
  const longTerm = fs.filter((f) => f && f.lvl >= 4).length;
  const level = tried === 0 ? 0 : longTerm >= 9 ? 4 : mastered >= 8 ? 3 : mastered >= 4 || tried >= 8 ? 2 : 1;
  return { mastered, tried, level };
}

/**
 * Smart training: 40 % problem facts, 30 % to consolidate, 20 % mastered due for review,
 * 10 % new or harder; shares move to what exists. Facts come from the given scope.
 */
export function smartFacts(state: MathState, scope: string[], count: number, today: string, rng: Rng): string[] {
  const shuffle = (a: string[]) => a.map((x) => [rng(), x] as const).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
  const st = (k: string) => state.facts[k];
  const problem = shuffle(scope.filter((k) => st(k) && (st(k)!.lvl <= 1 || st(k)!.r.endsWith("x"))));
  const consolidate = shuffle(scope.filter((k) => st(k)?.lvl === 2 && !problem.includes(k)));
  const mastered = shuffle(scope.filter((k) => (st(k)?.lvl ?? 0) >= 3 && factDue(st(k)!) <= today));
  const fresh = shuffle(scope.filter((k) => !st(k)));
  const plan: [string[], number][] = [[problem, 0.4], [consolidate, 0.3], [mastered, 0.2], [fresh, 0.1]];
  const out: string[] = [];
  for (const [list, share] of plan) out.push(...list.slice(0, Math.round(count * share)));
  // Fill from whatever is left, in priority order, then repeat if the scope is small.
  for (const list of [problem, consolidate, fresh, mastered, shuffle(scope)]) for (const k of list) if (out.length < count && !out.includes(k)) out.push(k);
  for (let i = 0; out.length < count && scope.length; i++) out.push(scope[i % scope.length]!);
  return shuffle(out.slice(0, count));
}

/** Facts answered wrong recently (for "Opravuji chyby"). */
export function problemFacts(state: MathState): string[] {
  return Object.entries(state.facts).filter(([, f]) => f.w > 0 && (f.r.slice(-3).includes("x") || f.lvl <= 1)).sort((a, b) => b[1].w - a[1].w).map(([k]) => k);
}

export const BADGES = [
  { id: "prvni-poctar", icon: "🧮", name: "První počtář", text: "Dokončil(a) jsi první rozcvičku." },
  { id: "opravar-chyb", icon: "🛠️", name: "Opravář chyb", text: "Opravil(a) jsi 10 příkladů, které ti předtím nešly." },
  { id: "moudra-sova", icon: "🦉", name: "Moudrá sova", text: "Trénoval(a) jsi v 5 různých dnech." },
  { id: "mistr-male-nasobilky", icon: "🏅", name: "Mistr malé násobilky", text: "Celou malou násobilku zvládáš samostatně." },
  { id: "mistr-deleni", icon: "➗", name: "Mistr dělení", text: "Celé dělení v malé násobilce zvládáš samostatně." },
  { id: "pamet-jako-slon", icon: "🐘", name: "Paměť jako slon", text: "20 příkladů máš dlouhodobě zvládnutých." },
  { id: "kral-velke-nasobilky", icon: "👑", name: "Král velké násobilky", text: "Velkou násobilku (11–20 × 1–10) zvládáš samostatně." },
] as const;

/** Badges earned now that were not earned before (effort, progress, long-term mastery). */
export function newBadges(state: MathState): string[] {
  const has = (id: string) => !!state.badges[id];
  const lvl = (k: string) => state.facts[k]?.lvl ?? 0;
  const days = new Set(state.sessions.map((s) => s.at.slice(0, 10))).size;
  const all = (list: string[]) => list.every((k) => lvl(k) >= 3 || (k.startsWith("m") && (state.facts[k.replace(/^m(\d+)x(\d+)$/, "m$2x$1")]?.lvl ?? 0) >= 3));
  const rules: [string, boolean][] = [
    ["prvni-poctar", state.sessions.length >= 1],
    ["opravar-chyb", state.fixes >= 10],
    ["moudra-sova", days >= 5],
    ["mistr-male-nasobilky", all(smallMulFacts())],
    ["mistr-deleni", smallDivFacts().every((k) => lvl(k) >= 3)],
    ["pamet-jako-slon", Object.values(state.facts).filter((f) => f.lvl >= 4).length >= 20],
    ["kral-velke-nasobilky", bigMulFacts(10).every((k) => lvl(k) >= 3)],
  ];
  return rules.filter(([id, ok]) => ok && !has(id)).map(([id]) => id);
}

/** Record key of a timed run. */
export const recordKey = (secs: number, cats: MathCategory[]) => `${secs}|${[...cats].sort().join(",")}`;

export function taskFactsInScope(s: MathSettings): string[] {
  const out: string[] = [];
  const small = s.tables.filter((t) => t <= 10);
  const big = s.tables.filter((t) => t > 10);
  const sm = small.length ? small : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const bg = big.length ? big : [11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
  for (const c of s.categories) {
    if (c === "mala-nasobilka" || c === "mix") for (const a of sm) for (let b = 1; b <= 10; b++) out.push(`m${a}x${b}`);
    if (c === "deleni-male" || c === "mix") for (const a of sm) for (let q = 1; q <= 10; q++) out.push(`d${a * q}:${a}`);
    if (c === "velka-nasobilka") for (const a of bg) for (let b = 1; b <= s.bigUpTo; b++) out.push(`m${a}x${b}`);
    if (c === "deleni-velke") for (const a of bg) for (let q = 1; q <= s.bigUpTo; q++) out.push(`d${a * q}:${a}`);
    if (["nasobeni-nuly", "deleni-nuly", "nasobeni-viceciferne", "deleni-viceciferne", "deleni-zbytek"].includes(c)) out.push(`${c}@${c === "deleni-zbytek" ? (s.difficulty >= 2 ? 2 : 1) : s.difficulty}`);
  }
  return [...new Set(out)];
}

export type { MathTask };
