import { describe, expect, it } from "vitest";
import { adaptAfterAnswer, composeChallenge, reasonText, reorderRemaining, skillDue, skillNeed, type PlanQuestion, type SkillView } from "../src/adapt.js";
import type { MasteryEvent } from "../src/mastery.js";

const ev = (q: string, d: string, o: "c" | "x" = "c", h = 0): MasteryEvent => ({ q, d, o, h, k: 2 });

describe("skillDue", () => {
  it("follows the intervals", () => {
    expect(skillDue([ev("a", "2026-12-01", "x")], 1)).toBe("2026-12-01");
    expect(skillDue([ev("a", "2026-12-01", "c", 3)], 1)).toBe("2026-12-02");
    expect(skillDue([ev("a", "2026-12-01")], 1)).toBe("2026-12-04");
    expect(skillDue([ev("a", "2026-12-01"), ev("b", "2026-12-04")], 3)).toBe("2026-12-11");
    expect(skillDue([ev("a", "2026-12-01"), ev("b", "2026-12-04"), ev("c", "2026-12-11")], 3)).toBe("2026-12-25");
    expect(skillDue([ev("a", "2026-12-01")], 4)).toBe("2026-12-31");
  });
});

const qs: PlanQuestion[] = [
  { id: "m1", skillId: "mal", difficulty: 1, diagnostic: true },
  { id: "m2", skillId: "mal", difficulty: 1 },
  { id: "n1", skillId: "nul", difficulty: 2 },
  { id: "n2", skillId: "nul", difficulty: 2, variantOf: "n1" },
  { id: "n3", skillId: "nul", difficulty: 3 },
  { id: "s1", skillId: "sci", difficulty: 1 },
  { id: "s2", skillId: "sci", difficulty: 2 },
];
const sv = (id: string, events: MasteryEvent[], level: number, peak = level): SkillView => ({ id, title: id.toUpperCase(), events, level, peak });

describe("composeChallenge", () => {
  const skills = new Map([
    ["nul", sv("nul", [ev("n1", "2026-12-10", "x"), ev("n2", "2026-12-10", "x"), ev("n1", "2026-12-11", "x"), ev("n3", "2026-12-11")], 1)],
    ["sci", sv("sci", [ev("s1", "2026-12-01"), ev("s2", "2026-12-02"), ev("s1", "2026-12-03")], 3)],
  ]);
  it("mixes warm-up, new, problem and review and explains why", () => {
    const p = composeChallenge(qs, skills, { size: 5, today: "2026-12-12", examInDays: null, byParent: false, rng: () => 0.5 });
    expect(p.questionIds).toHaveLength(5);
    expect(p.questionIds.filter((id) => id.startsWith("n")).length).toBeGreaterThanOrEqual(2);
    expect(p.reason.kind).toBe("problem");
    expect(reasonText(p.reason)).toContain("NUL");
  });
  it("is short after a pause and with few questions", () => {
    const p = composeChallenge(qs, skills, { size: 5, today: "2026-12-12", examInDays: null, byParent: false, lastActive: "2026-12-01" });
    expect(p.questionIds).toHaveLength(3);
    expect(p.reason.kind).toBe("back");
    expect(composeChallenge(qs.slice(0, 2), new Map(), { size: 5, today: "2026-12-12", examInDays: null, byParent: false }).questionIds).toHaveLength(2);
  });
  it("exam has priority over problems in the reason", () => {
    const p = composeChallenge(qs, skills, { size: 5, today: "2026-12-12", examInDays: 3, byParent: false });
    expect(reasonText(p.reason)).toMatch(/^Za 3 dny tě čeká písemka/);
  });
  it("needs", () => {
    expect(skillNeed(undefined, "2026-12-12")).toBe("new");
    expect(skillNeed(skills.get("nul"), "2026-12-12")).toBe("problem");
  });
});

describe("adaptAfterAnswer", () => {
  const ctx = (over = {}) => ({ questions: qs, used: new Set(["n1"]), history: [], inserted: 0, prerequisites: (s: string) => (s === "nul" ? ["mal"] : []), retried: new Set<string>(), basicsDone: new Set<string>(), ...over });
  it("offers a similar example after strong help", () => {
    const r = adaptAfterAnswer({ questionId: "n1", skillId: "nul", correct: true, hintLevel: 3 }, ctx());
    expect(r?.kind).toBe("variant");
    expect(r?.ids).toEqual(["n2"]);
  });
  it("nothing after an independent success", () => {
    expect(adaptAfterAnswer({ questionId: "n1", skillId: "nul", correct: true, hintLevel: 0 }, ctx())).toBeNull();
  });
  it("checks basics after repeated errors, diagnostic first, then returns", () => {
    const r = adaptAfterAnswer({ questionId: "n1", skillId: "nul", correct: false, hintLevel: 0 }, ctx({ history: [{ questionId: "n3", skillId: "nul", correct: false, hintLevel: 0 }] }));
    expect(r?.kind).toBe("basics");
    expect(r?.ids).toEqual(["m1", "m2", "n1"]);
  });
  it("a mistake pointing to a basic skill checks it at once", () => {
    const r = adaptAfterAnswer({ questionId: "n1", skillId: "nul", correct: false, hintLevel: 0, mistakeSkill: "mal" }, ctx());
    expect(r?.kind).toBe("basics");
  });
  it("retry later when nothing similar, and respects the cap", () => {
    const r = adaptAfterAnswer({ questionId: "x", correct: false, hintLevel: 0 }, ctx());
    expect(r).toMatchObject({ kind: "retry", ids: ["x"], at: 3 });
    expect(adaptAfterAnswer({ questionId: "x", correct: false, hintLevel: 0 }, ctx({ inserted: 3 }))).toBeNull();
  });
});

describe("reorderRemaining", () => {
  it("harder after two independent successes, easier after an error", () => {
    const rem = [qs[4]!, qs[5]!, qs[3]!]; // n3(3), s1, n2(2)
    const up = reorderRemaining(rem, "nul", [{ questionId: "a", skillId: "nul", correct: true, hintLevel: 0 }, { questionId: "b", skillId: "nul", correct: true, hintLevel: 0 }]);
    expect(up[0]!.id).toBe("n3");
    const down = reorderRemaining(rem, "nul", [{ questionId: "a", skillId: "nul", correct: false, hintLevel: 0 }]);
    expect(down[0]!.id).toBe("n2");
  });
});

import { mastery } from "../src/mastery.js";
describe("simulation over days (ETAPA 5)", () => {
  it("regular independent practice reaches Mám zvládnuto only after spaced days, a pause adds no backlog", () => {
    const days = ["2026-12-01", "2026-12-02", "2026-12-04", "2026-12-08"];
    let events: MasteryEvent[] = [];
    let prev = { level: 0, peak: 0 };
    const levels: number[] = [];
    days.forEach((d, i) => {
      events = [...events, ev(`q${i * 2 + 1}`, d), ev(`q${i * 2 + 2}`, d)];
      const s = mastery(events, prev);
      prev = { level: s.level, peak: s.peak };
      levels.push(s.level);
    });
    expect(levels).toEqual([1, 3, 3, 4]); // day 1: only 2 answers = málo údajů
    // 30 days later only the next review date matters, nothing piles up
    expect(skillDue(events, 4)).toBe("2027-01-07");
    const back = composeChallenge(qs, new Map(), { size: 5, today: "2027-01-20", examInDays: null, byParent: false, lastActive: "2026-12-08" });
    expect(back.questionIds.length).toBeLessThanOrEqual(3);
  });
});
