import { describe, expect, it } from "vitest";
import { skillStats, weekSummary, weeklyTrend } from "../src/insights.js";
import type { MasteryEvent } from "../src/mastery.js";
import type { SkillView } from "../src/adapt.js";

const ev = (q: string, d: string, o: "c" | "x" = "c", h = 0): MasteryEvent => ({ q, d, o, h, k: 2 });
const sv = (id: string, title: string, events: MasteryEvent[], level: number): SkillView => ({ id, title, events, level, peak: level });

describe("insights", () => {
  it("weekly trend buckets", () => {
    const t = weeklyTrend([ev("a", "2026-12-12"), ev("b", "2026-12-11", "x"), ev("c", "2026-12-01")], "2026-12-12", 2);
    expect(t).toHaveLength(2);
    expect(t[1]).toMatchObject({ answers: 2, rate: 0.5 });
    expect(t[0]!.answers).toBe(1);
  });
  it("repeated wrong questions and hint share", () => {
    const s = skillStats(sv("x", "X", [ev("t/q1", "2026-12-10", "x"), ev("t/q1", "2026-12-11", "x"), ev("t/q2", "2026-12-11", "c", 2)], 1), "2026-12-12");
    expect(s.repeatedWrong).toEqual([{ q: "t/q1", times: 2 }]);
    expect(s.hintShare).toBeCloseTo(1 / 3);
  });
  it("help names a weak prerequisite with numbers", () => {
    const mal = sv("mal", "Malá násobilka", [ev("t/m1", "2026-12-10", "x"), ev("t/m2", "2026-12-10", "x"), ev("t/m1", "2026-12-11", "x"), ev("t/m3", "2026-12-11")], 1);
    const nul = sv("nul", "Násobení s nulami", [ev("t/n1", "2026-12-10", "x"), ev("t/n2", "2026-12-11", "x"), ev("t/n1", "2026-12-11", "x")], 1);
    const w = weekSummary([mal, nul], "2026-12-12", (id) => (id === "nul" ? ["mal"] : []), (k) => ({ "t/m1": "7 · 8 =" })[k]);
    expect(w.help.some((h) => h.includes("„Malá násobilka“ je úspěšnost 25 %") && h.includes("7 · 8 ="))).toBe(true);
    expect(w.practise.map((p) => p.id)).toEqual(["mal", "nul"]);
  });
  it("grew this week", () => {
    const s = sv("a", "A", [ev("q1", "2026-12-01"), ev("q2", "2026-12-10"), ev("q3", "2026-12-10"), ev("q4", "2026-12-11")], 3);
    const w = weekSummary([s], "2026-12-12", () => [], () => undefined);
    expect(w.grew[0]).toMatchObject({ title: "A", to: 3 });
    expect(w.independentThisWeek).toBe(3);
  });
});
