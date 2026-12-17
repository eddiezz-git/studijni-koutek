import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GAMES, availability, buildGame, effectiveLearning, firstLetter, materialOf, seededRng, type GameTopic } from "../src/index.js";

const load = (name: string): GameTopic => {
  const t = JSON.parse(readFileSync(new URL(`../../../fixtures/hry/${name}.json`, import.meta.url), "utf8")).topics[0];
  if (t.learningItems) t.learningItems = t.learningItems.map((i: { categoryIds?: string[] }) => ({ categoryIds: [], ...i }));
  return { id: t.externalKey, flashcards: [], questions: [], notes: [], ...t };
};
const farm = load("farm-animals"), les = load("les"), cz = load("cteni-zviratka"), numbers = load("numbers-1-12"), school = load("school-things");
const menu = (t: GameTopic, grade: number, voice = true) => {
  const learning = effectiveLearning(grade, {});
  return GAMES.filter((g) => availability(g, { access: true, grade, subject: t.subject, learning, material: materialOf(t, grade), voice }).ok).map((g) => g.id);
};

describe("letters", () => {
  it("Ch is one letter in Czech", () => {
    expect(firstLetter("chobotnice", "cs")).toBe("Ch");
    expect(firstLetter("kočka", "cs")).toBe("K");
  });
});

describe("menus of the test scenarios", () => {
  it("first grade gets picture, listening and beginner games", () => {
    expect(menu(farm, 1)).toEqual(expect.arrayContaining(["pexeso-obrazky", "dvojice", "trideni-jednoduche", "pismena", "doplnit-pismeno", "poslech", "slovicka", "obrazky"]));
    expect(menu(cz, 1)).toEqual(expect.arrayContaining(["slabiky", "pismena", "seradit", "obrazky"]));
    expect(menu(numbers, 1)).toEqual(expect.arrayContaining(["pexeso-obrazky", "poslech", "slovicka", "seradit"]));
    expect(menu(school, 1)).toEqual(expect.arrayContaining(["pexeso-obrazky", "trideni-jednoduche"]));
  });
  it("fourth grade does not get games for beginning readers", () => {
    const m = [...menu(farm, 4), ...menu(les, 4)];
    for (const g of ["pismena", "slabiky", "doplnit-pismeno", "pexeso-obrazky", "dvojice", "trideni-jednoduche"]) expect(m).not.toContain(g);
    expect(menu(les, 4)).toEqual(expect.arrayContaining(["doplnovani", "hledej-chybu", "detektiv", "vysvetli", "obrazky", "pravda-lez", "seradit"]));
    expect(menu(farm, 4)).toEqual(expect.arrayContaining(["anglicke-vety", "slovicka", "poslech"]));
  });
  it("listening needs a voice", () => {
    expect(menu(farm, 1, false)).not.toContain("poslech");
  });
});

describe("tasks", () => {
  const l1 = effectiveLearning(1, {}), l4 = effectiveLearning(4, {});
  it("every choice task has its right answer among the options, once", () => {
    for (const [id, t, l] of [["pismena", cz, l1], ["doplnit-pismeno", farm, l1], ["poslech", farm, l1], ["slovicka", farm, l1], ["obrazky", les, l4], ["poslech", farm, l4]] as const) {
      const r = buildGame(id, materialOf(t, l === l1 ? 1 : 4), l, t.subject, seededRng(5));
      if (r?.kind !== "choice") throw new Error(id);
      for (const task of r.tasks) {
        expect(task.options.filter((o) => o.id === task.correct)).toHaveLength(1);
        expect(new Set(task.options.map((o) => o.id)).size).toBe(task.options.length);
        expect(task.options.length).toBeLessThanOrEqual(l.def.choices.max);
      }
    }
  });
  it("missing letter keeps the word otherwise", () => {
    const r = buildGame("doplnit-pismeno", materialOf(farm, 1), l1, "anglictina", seededRng(1));
    if (r?.kind !== "choice") throw new Error("choice");
    for (const t of r.tasks) expect(t.show!.text!.replace("_", t.correct).toLowerCase()).toBe(t.speak!.text.toLowerCase());
  });
  it("older child types the English word; the younger one chooses", () => {
    expect(buildGame("slovicka", materialOf(farm, 4), l4, "anglictina", seededRng(2))?.kind).toBe("type");
    expect(buildGame("slovicka", materialOf(farm, 1), l1, "anglictina", seededRng(2))?.kind).toBe("choice");
  });
  it("syllables and sentences build the word", () => {
    const s = buildGame("slabiky", materialOf(cz, 1), l1, "cesky-jazyk", seededRng(3));
    if (s?.kind !== "build") throw new Error("build");
    for (const t of s.tasks) expect(t.parts.join("")).toBe(t.speak!.text);
    const w = buildGame("anglicke-vety", materialOf(farm, 4), l4, "anglictina", seededRng(3));
    expect(w?.kind).toBe("build");
  });
  it("find the mistake marks the wrong words", () => {
    const r = buildGame("hledej-chybu", materialOf(les, 4), l4, "prirodoveda", seededRng(4));
    if (r?.kind !== "fix") throw new Error("fix");
    for (const t of r.tasks) expect(t.tokens.slice(t.wrongFrom, t.wrongTo + 1).join(" ")).toMatch(/žalud|pták|plazy/);
  });
  it("detective gives clues as hints", () => {
    const r = buildGame("detektiv", materialOf(les, 4), l4, "prirodoveda", seededRng(6));
    if (r?.kind !== "type") throw new Error("type");
    expect(r.tasks[0]!.clues!.length).toBeGreaterThan(1);
  });
});

import { countingTasks, sumTasks } from "../src/index.js";
describe("math with pictures", () => {
  it("counting shows as many objects as the answer, in rows of five", () => {
    for (const t of countingTasks(40, 3, 1, seededRng(8))) {
      if (t.key.startsWith("count-")) {
        const rows = t.show!.text!.split("\n");
        expect([...t.show!.text!.replace(/\n/g, "")].length).toBe(Number(t.correct));
        expect(rows.every((r) => [...r].length <= 5)).toBe(true);
      }
      if (t.key.startsWith("more-")) expect(Number(t.correct)).toBe(Math.max(...t.options.map((o) => Number(o.id))));
      expect(t.speak?.text.length).toBeGreaterThan(3);
    }
  });
  it("right answer is among the options and in range", () => {
    for (const level of [1, 2, 3]) {
      for (const t of [...countingTasks(24, 4, level, seededRng(level)), ...sumTasks(24, 4, level, seededRng(level + 9))]) {
        expect(t.options.filter((o) => o.id === t.correct)).toHaveLength(1);
        for (const o of t.options) if (/^\d+$/.test(o.id)) expect(Number(o.id)).toBeLessThanOrEqual(level >= 3 ? 20 : 10);
      }
    }
  });
  it("the sums are right", () => {
    for (const t of sumTasks(30, 4, 3, seededRng(4))) {
      const line = t.show!.text!.split("\n").pop()!;
      if (!line.endsWith("= ?")) continue;
      const [a, op, b] = line.replace("= ?", "").trim().split(" ");
      if (op === "+") expect(Number(t.correct)).toBe(Number(a) + Number(b));
      if (op === "−") expect(Number(t.correct)).toBe(Number(a) - Number(b));
    }
  });
});
