// Math warm-up as skills for the knowledge map (ADR-026): one skill per table, division
// by each number, remainder, zeros, multi-digit operations. Derived from the fact store.
import { addDays } from "../adapt.js";
import type { MathCategory } from "./generate.js";
import { factDue, type FactState, type MathState } from "./facts.js";

export interface MathSkillRow {
  id: string;
  title: string;
  group: "Malá násobilka" | "Velká násobilka" | "Dělení" | "Další kategorie";
  /** Facts belonging to the skill (for practice). */
  facts: string[];
  category: MathCategory;
  table?: number;
  level: number;
  answers: number;
  /** Share of independent correct among recent results (last 8 per fact). */
  independentRate: number | null;
  last: string | null;
  nextReview: string | null;
  /** Most frequent wrong facts with the child's answers. */
  errors: { fact: string; wrong: number; answers: string[] }[];
  /** Tried facts / all facts of the skill. */
  tried: number;
  total: number;
  need: "problem" | "due" | "fine" | "new" | "learning";
  trend: { from: string; answers: number; rate: number | null }[];
}

function groupRow(id: string, title: string, group: MathSkillRow["group"], category: MathCategory, facts: string[], st: MathState, today: string, table?: number): MathSkillRow {
  const fs = facts.map((k) => [k, st.facts[k]] as const).filter((x): x is readonly [string, FactState] => !!x[1]);
  const answers = fs.reduce((n, [, f]) => n + f.a, 0);
  const recent = fs.map(([, f]) => f.r).join("");
  const independentRate = recent.length ? (recent.match(/c/g) ?? []).length / recent.length : null;
  const last = fs.reduce<string | null>((m, [, f]) => (!m || f.last > m ? f.last : m), null);
  const dues = fs.map(([, f]) => factDue(f)).sort();
  const lv = fs.length ? fs.reduce((n, [, f]) => n + f.lvl, 0) / facts.length : 0;
  const level = !fs.length ? 0 : lv >= 3.5 ? 4 : lv >= 2.6 ? 3 : lv >= 1.6 ? 2 : 1;
  const errors = fs.filter(([, f]) => f.w > 0).sort((a, b) => b[1].w - a[1].w).slice(0, 3).map(([k, f]) => ({ fact: k, wrong: f.w, answers: f.wa }));
  const problem = fs.some(([, f]) => f.r.slice(-3).split("").filter((x) => x === "x").length >= 2) || (independentRate !== null && independentRate < 0.5 && answers >= 4);
  const due = dues[0] ?? null;
  const need: MathSkillRow["need"] = !fs.length ? "new" : problem ? "problem" : due && due <= today && level >= 3 ? "due" : level >= 3 ? "fine" : "learning";
  // Trend from the "last" day only is not enough; use per-week counts of facts last practised.
  const trend = [3, 2, 1, 0].map((w) => {
    const from = addDays(today, -7 * w - 6), to = addDays(today, -7 * w);
    const inW = fs.filter(([, f]) => f.last >= from && f.last <= to);
    const r = inW.map(([, f]) => f.r.slice(-2)).join("");
    return { from, answers: inW.length, rate: r.length ? (r.match(/[ch]/g) ?? []).length / r.length : null };
  });
  return { id, title, group, facts, category, ...(table ? { table } : {}), level, answers, independentRate, last, nextReview: due, errors, tried: fs.length, total: facts.length, need, trend };
}

export function mathSkillRows(st: MathState, today: string): MathSkillRow[] {
  const rows: MathSkillRow[] = [];
  for (let n = 1; n <= 10; n++) rows.push(groupRow(`rozcvicka-nasobilka-${n}`, `Násobilka ${n}`, "Malá násobilka", "mala-nasobilka", Array.from({ length: 10 }, (_, i) => `m${n}x${i + 1}`).concat(Array.from({ length: 10 }, (_, i) => `m${i + 1}x${n}`).filter((k) => k !== `m${n}x${n}`)), st, today, n));
  for (let n = 11; n <= 20; n++) { const facts = Array.from({ length: 20 }, (_, i) => `m${n}x${i + 1}`); if (facts.some((k) => st.facts[k])) rows.push(groupRow(`rozcvicka-velka-${n}`, `Násobilka ${n}`, "Velká násobilka", "velka-nasobilka", facts, st, today, n)); }
  for (let n = 1; n <= 10; n++) rows.push(groupRow(`rozcvicka-deleni-${n}`, `Dělení ${n}`, "Dělení", "deleni-male", Array.from({ length: 10 }, (_, i) => `d${n * (i + 1)}:${n}`), st, today, n));
  for (let n = 11; n <= 20; n++) { const facts = Array.from({ length: 20 }, (_, i) => `d${n * (i + 1)}:${n}`); if (facts.some((k) => st.facts[k])) rows.push(groupRow(`rozcvicka-deleni-${n}`, `Dělení ${n}`, "Dělení", "deleni-velke", facts, st, today, n)); }
  const other: [MathCategory, string][] = [["deleni-zbytek", "Dělení se zbytkem"], ["nasobeni-nuly", "Násobení s nulami"], ["deleni-nuly", "Dělení s nulami"], ["nasobeni-viceciferne", "Písemné násobení víceciferných čísel"], ["deleni-viceciferne", "Písemné dělení víceciferných čísel"]];
  for (const [c, title] of other) rows.push(groupRow(`rozcvicka-${c}`, title, "Další kategorie", c, [1, 2, 3].map((d) => `${c}@${d}`), st, today));
  return rows;
}
