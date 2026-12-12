import { describe, expect, it } from "vitest";
import { CATEGORIES, checkAnswer, defaultSettings, generateSession, similarTask, taskForFact, type MathSettings, type MathTask } from "../src/math/generate.js";
import { emptyMathState, factDue, factLevel, newBadges, recordAnswers, smartFacts, smallMulFacts, tableLevel, taskFactsInScope } from "../src/math/facts.js";
import { seededRng } from "../src/random.js";

const S = (over: Partial<MathSettings> = {}): MathSettings => ({ categories: ["mala-nasobilka"], tables: [], bigUpTo: 10, difficulty: 2, formats: ["result"], count: 20, ...over });

/** Evaluate the task's true value from its operation. */
function verify(t: MathTask) {
  const { kind, a, b, c, r } = t.op;
  if (kind === "mul") expect(a * b).toBe(c);
  else { expect(b).not.toBe(0); expect(b * c + (r ?? 0)).toBe(a); if (r !== undefined) expect(r).toBeLessThan(b); }
  if (t.answer.kind === "number") {
    if (t.format === "result" || t.format === "choice") expect(t.answer.value).toBe(c);
    if (t.choices) { expect(t.choices).toContain(t.answer.value); expect(new Set(t.choices).size).toBe(t.choices.length); }
  }
}

describe("math generators", () => {
  it("every category, format and difficulty is mathematically correct (2000 tasks)", () => {
    const rng = seededRng(42);
    for (const def of Object.values(CATEGORIES)) for (const f of def.formats) for (const d of [1, 2, 3] as const) {
      for (let i = 0; i < 25; i++) {
        const t = { ...def.make(S({ difficulty: d, bigUpTo: i % 2 ? 20 : 10 }), rng, f), id: "x" } as MathTask;
        verify(t);
        if (t.format === "missing-b" && t.op.kind === "mul") expect(t.answer).toEqual({ kind: "number", value: t.op.b });
        if (t.format === "missing-a" && t.op.kind === "div") expect(t.answer).toEqual({ kind: "number", value: t.op.a });
        if (t.answer.kind === "bool") expect(typeof t.answer.value).toBe("boolean");
      }
    }
  });
  it("respects selected tables and covers them evenly", () => {
    const tasks = generateSession(S({ tables: [7, 8], count: 20 }), seededRng(1));
    expect(tasks).toHaveLength(20);
    expect(tasks.every((t) => t.op.a === 7 || t.op.a === 8)).toBe(true);
    const sevens = tasks.filter((t) => t.op.a === 7).length;
    expect(sevens).toBe(10);
  });
  it("no immediate repeats, but works with a tiny pool", () => {
    const tasks = generateSession(S({ tables: [1], count: 30 }), seededRng(3));
    expect(tasks).toHaveLength(30);
    for (let i = 1; i < tasks.length; i++) expect(tasks[i]!.fact).not.toBe(tasks[i - 1]!.fact);
  });
  it("big table range 1–20 and division ranges", () => {
    const big = generateSession(S({ categories: ["velka-nasobilka"], tables: [13], bigUpTo: 20, count: 30 }), seededRng(5));
    expect(big.every((t) => t.op.a === 13 && t.op.b >= 1 && t.op.b <= 20)).toBe(true);
    expect(big.some((t) => t.op.b > 10)).toBe(true);
    const div = generateSession(S({ categories: ["deleni-male"], count: 50 }), seededRng(6));
    expect(div.every((t) => t.op.b >= 1 && t.op.b <= 10 && t.op.c >= 1 && t.op.c <= 10 && Number.isInteger(t.op.c))).toBe(true);
  });
  it("remainder answers are validated exactly", () => {
    const t = { ...CATEGORIES["deleni-zbytek"].make(S(), seededRng(9), "result", 7), id: "x" } as MathTask;
    if (t.answer.kind !== "remainder") throw new Error();
    expect(checkAnswer(t, { q: t.answer.q, r: t.answer.r })).toBe(true);
    expect(checkAnswer(t, { q: t.answer.q, r: t.answer.r + 1 })).toBe(false);
    expect(t.answer.r).toBeGreaterThan(0);
  });
  it("hints for 7 × 8 follow the neighbour fact", () => {
    const t = taskForFact("m7x8", S(), seededRng(1))!;
    expect(t.hints).toEqual(["Kolik je 7 × 7?", "7 × 7 je 49.", "Přidej ještě jednou 7.", "49 + 7 = 56."]);
    const d = taskForFact("d56:7", S(), seededRng(1))!;
    expect(d.hints[0]).toBe("Kterým číslem musíš vynásobit 7, aby vzniklo 56?");
  });
  it("similar task keeps the table", () => {
    const t = { ...taskForFact("m7x8", S(), seededRng(1))!, id: "a" } as MathTask;
    const s = similarTask(t, S(), seededRng(2));
    expect(s.fact).toBe("m7x9");
  });
  it("mix and multi-digit division are exact", () => {
    const tasks = generateSession(S({ categories: ["mix"], count: 50, difficulty: 3 }), seededRng(11));
    tasks.forEach((t) => verify(t as MathTask));
    expect(new Set(tasks.map((t) => t.category)).size).toBeGreaterThan(3);
  });
  it("different order each new training", () => {
    const a = generateSession(S({ count: 10 }), seededRng(1)).map((t) => t.fact).join();
    const b = generateSession(S({ count: 10 }), seededRng(2)).map((t) => t.fact).join();
    expect(a).not.toBe(b);
  });
  it("defaults by grade", () => {
    expect(defaultSettings(1).formats).toEqual(["choice"]);
    expect(defaultSettings(4).categories).toContain("deleni-male");
  });
});

describe("math facts", () => {
  const rec = (st: ReturnType<typeof emptyMathState>, fact: string, day: string, correct = true, hint = 0) => recordAnswers(st, [{ fact, correct, hint, given: correct ? undefined : "54" }], day).state;
  it("top level needs independent successes on different days", () => {
    let st = emptyMathState();
    for (let i = 0; i < 6; i++) st = rec(st, "m7x8", "2026-12-01");
    expect(st.facts["m7x8"]!.lvl).toBe(2); // same day only
    st = rec(st, "m7x8", "2026-12-03");
    expect(st.facts["m7x8"]!.lvl).toBe(3);
    st = rec(st, "m7x8", "2026-12-09");
    expect(st.facts["m7x8"]!.lvl).toBe(4);
    expect(factDue(st.facts["m7x8"]!)).toBe("2027-01-08");
  });
  it("one error drops one level, wrong answers are kept, fixes are counted", () => {
    let st = emptyMathState();
    for (const d of ["2026-12-01", "2026-12-02", "2026-12-03"]) st = rec(st, "m6x9", d);
    expect(st.facts["m6x9"]!.lvl).toBe(3);
    st = rec(st, "m6x9", "2026-12-04", false);
    expect(st.facts["m6x9"]!.lvl).toBe(2);
    expect(st.facts["m6x9"]!.peak).toBe(3);
    expect(st.facts["m6x9"]!.wa).toEqual(["54"]);
    const r = recordAnswers(st, [{ fact: "m6x9", correct: true, hint: 0 }], "2026-12-04");
    expect(r.fixed).toEqual(["m6x9"]);
    expect(r.state.fixes).toBe(1);
  });
  it("hints count as help, not as independent", () => {
    let st = emptyMathState();
    for (const d of ["2026-12-01", "2026-12-02", "2026-12-03"]) st = rec(st, "m3x4", d, true, 2);
    expect(st.facts["m3x4"]!.lvl).toBe(2);
    expect(factLevel({ ...st.facts["m3x4"]! })).toBe(2);
  });
  it("smart selection follows the shares and fills a small scope", () => {
    let st = emptyMathState();
    st = rec(st, "m7x8", "2026-12-01", false);
    st = rec(st, "m7x7", "2026-12-01", false);
    const picked = smartFacts(st, ["m7x7", "m7x8", "m7x9", "m7x10"], 10, "2026-12-02", seededRng(1));
    expect(picked).toHaveLength(10);
    expect(picked.filter((k) => k === "m7x8" || k === "m7x7").length).toBeGreaterThanOrEqual(2);
  });
  it("tables, scope and badges", () => {
    let st = emptyMathState();
    expect(tableLevel(st, 7).level).toBe(0);
    st = { ...st, sessions: [{ at: "2026-12-01T10:00:00Z", mode: "practice", categories: ["mala-nasobilka"], total: 5, correct: 5, independent: 5 }] };
    expect(newBadges(st)).toEqual(["prvni-poctar"]);
    expect(taskFactsInScope(S({ tables: [7] }))).toHaveLength(10);
    expect(smallMulFacts()).toHaveLength(100);
  });
});

import { mathSkillRows } from "../src/math/skills.js";
describe("math skills for the knowledge map", () => {
  it("one row per table and division, levels from facts, errors listed", () => {
    let st = emptyMathState();
    for (const d of ["2026-12-01", "2026-12-02", "2026-12-03"]) for (let b = 1; b <= 10; b++) st = recordAnswers(st, [{ fact: `m7x${b}`, correct: true, hint: 0 }], d).state;
    st = recordAnswers(st, [{ fact: "m8x7", correct: false, hint: 0, given: "54" }, { fact: "m8x7", correct: false, hint: 0, given: "54" }], "2026-12-04").state;
    const rows = mathSkillRows(st, "2026-12-05");
    const r7 = rows.find((r) => r.id === "rozcvicka-nasobilka-7")!;
    expect(r7.level).toBeGreaterThanOrEqual(2);
    expect(r7.errors[0]).toMatchObject({ fact: "m8x7", wrong: 2, answers: ["54", "54"] });
    expect(rows.find((r) => r.id === "rozcvicka-nasobilka-8")!.need).toBe("problem");
    expect(rows.find((r) => r.id === "rozcvicka-deleni-3")!.need).toBe("new");
    expect(rows.filter((r) => r.group === "Velká násobilka")).toHaveLength(0);
    expect(rows.some((r) => r.id === "rozcvicka-deleni-zbytek")).toBe(true);
  });
});
