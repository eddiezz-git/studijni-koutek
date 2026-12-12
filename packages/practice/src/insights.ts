// Parent insights from skill evidence (ADR-022). Every statement is backed by counted data.
import { addDays, skillDue, skillNeed, type SkillNeed, type SkillView } from "./adapt.js";
import { LEVELS, credit, mastery, type MasteryEvent } from "./mastery.js";

export interface WeekPoint {
  /** First day of the week window (YYYY-MM-DD). */
  from: string;
  answers: number;
  /** Weighted success 0–1, null without answers. */
  rate: number | null;
}

/** Success per 7-day window, oldest first (for a small trend chart). */
export function weeklyTrend(events: MasteryEvent[], today: string, weeks = 4): WeekPoint[] {
  const out: WeekPoint[] = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const from = addDays(today, -7 * w - 6);
    const to = addDays(today, -7 * w);
    const es = events.filter((e) => e.d >= from && e.d <= to);
    out.push({ from, answers: es.length, rate: es.length ? es.reduce((s, e) => s + credit(e), 0) / es.length : null });
  }
  return out;
}

export interface SkillStats {
  id: string;
  title: string;
  level: number;
  peak: number;
  levelName: string;
  fewData: boolean;
  need: SkillNeed;
  answers: number;
  independent: number;
  hintShare: number;
  /** Questions answered wrong at least twice (keys "topic/question"), most often first. */
  repeatedWrong: { q: string; times: number }[];
  last: string | null;
  nextReview: string | null;
  trend: WeekPoint[];
}

export function skillStats(s: SkillView, today: string): SkillStats {
  const st = mastery(s.events, { level: s.level, peak: s.peak });
  const wrong = new Map<string, number>();
  s.events.filter((e) => e.o === "x").forEach((e) => wrong.set(e.q, (wrong.get(e.q) ?? 0) + 1));
  return {
    id: s.id,
    title: s.title,
    level: s.level,
    peak: s.peak,
    levelName: LEVELS[s.level]!.name,
    fewData: s.events.length > 0 && st.fewData,
    need: skillNeed(s.events.length ? s : undefined, today),
    answers: s.events.length,
    independent: s.events.filter((e) => e.o === "c" && e.h === 0).length,
    hintShare: s.events.length ? s.events.filter((e) => e.h > 0).length / s.events.length : 0,
    repeatedWrong: [...wrong.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).map(([q, times]) => ({ q, times })),
    last: s.events[s.events.length - 1]?.d ?? null,
    nextReview: skillDue(s.events, s.level),
    trend: weeklyTrend(s.events, today),
  };
}

export interface WeekSummary {
  /** Skills whose level is higher than a week ago. */
  grew: { title: string; from: number; to: number }[];
  independentThisWeek: number;
  answersThisWeek: number;
  /** Skills that need practice, with the reason. */
  practise: { id: string; title: string; why: string }[];
  /** Data-backed suggestions for the parent. */
  help: string[];
}

const pct = (x: number) => `${Math.round(x * 100)} %`;

/**
 * Weekly summary for the parent.
 * `prerequisites(id)` gives skill ids a skill builds on; `prompt(key)` resolves "topic/q" to the question text.
 */
export function weekSummary(
  skills: SkillView[],
  today: string,
  prerequisites: (id: string) => string[],
  prompt: (key: string) => string | undefined,
): WeekSummary {
  const weekAgo = addDays(today, -7);
  const byId = new Map(skills.map((s) => [s.id, s]));
  const grew: WeekSummary["grew"] = [];
  let independentThisWeek = 0, answersThisWeek = 0;
  const practise: WeekSummary["practise"] = [];
  const help: string[] = [];
  for (const s of skills) {
    const week = s.events.filter((e) => e.d > weekAgo);
    answersThisWeek += week.length;
    independentThisWeek += week.filter((e) => e.o === "c" && e.h === 0).length;
    const before = s.events.filter((e) => e.d <= weekAgo);
    const then = before.length ? mastery(before).level : 0;
    if (week.length && s.level > then && s.level >= 2) grew.push({ title: s.title, from: then, to: s.level });
    const st = skillStats(s, today);
    if (st.need === "problem" || st.need === "due") {
      const recent = s.events.slice(-8);
      const ok = recent.filter((e) => e.o === "c").length;
      practise.push({ id: s.id, title: s.title, why: st.need === "due" ? `dřív zvládnuto, teď je čas na opakování (naposledy ${st.last})` : `z posledních ${recent.length} odpovědí ${ok} správně` });
    }
    if (st.need !== "problem") continue;
    // 1) A weak prerequisite explains errors in the advanced skill.
    const weakPre = prerequisites(s.id).map((id) => byId.get(id)).find((p) => p && p.events.length >= 3 && skillStats(p, today).need === "problem");
    if (weakPre) {
      const pre = skillStats(weakPre, today);
      const r = weakPre.events.slice(-8);
      help.push(`Při „${s.title}“ se opakují chyby a v návazné dovednosti „${weakPre.title}“ je úspěšnost ${pct(r.filter((e) => e.o === "c").length / r.length)} (z posledních ${r.length} odpovědí). Doporučujeme společně procvičit nejdřív „${weakPre.title}“.${pre.repeatedWrong[0] ? ` Nejčastěji chybná otázka: „${prompt(pre.repeatedWrong[0].q) ?? pre.repeatedWrong[0].q}“.` : ""}`);
      continue;
    }
    // 2) The same questions keep going wrong.
    if (st.repeatedWrong.length) {
      const list = st.repeatedWrong.slice(0, 3).map((w) => `„${prompt(w.q) ?? w.q}“ (${w.times}×)`).join(", ");
      help.push(`U „${s.title}“ se opakovaně chybuje ve stejných otázkách: ${list}. Projděte spolu vysvětlení a zkuste podobný příklad.`);
      continue;
    }
    // 3) Correct mostly with hints.
    if (st.hintShare >= 0.5 && st.answers >= 4) {
      help.push(`U „${s.title}“ dítě použilo nápovědu v ${Math.round(st.hintShare * st.answers)} z ${st.answers} odpovědí. Zkuste spolu jeden příklad bez nápovědy a nechte dítě vysvětlit postup.`);
      continue;
    }
    help.push(`U „${s.title}“ je v posledních odpovědích víc chyb (${practise.find((p) => p.id === s.id)?.why}). Krátké společné procvičení pomůže.`);
  }
  return { grew, independentThisWeek, answersThisWeek, practise, help };
}
