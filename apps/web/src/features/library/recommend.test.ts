import { describe, expect, it } from "vitest";
import type { ProgressDoc } from "@sk/schema";
import type { Topic } from "../../data/repo";
import { plural, QUESTIONS } from "../../ui/plural";
import { inDaysText, mistakesIn, quizCounts, recommend } from "./recommend";

const iso = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const q = (id: string) => ({ id, rev: 1, type: "true-false", prompt: id, answer: { correct: true } });
const topic = (id: string, n: number, exam?: string) =>
  ({ id, title: id, subject: "prirodoveda", questions: Array.from({ length: n }, (_, i) => q(`${id}${i}`)), notes: [], flashcards: [], examRef: exam ? { date: exam, edookitId: null } : undefined }) as unknown as Topic;
const progress = (wrong: string[]): ProgressDoc =>
  ({ studentId: "a", questions: Object.fromEntries(wrong.map((w) => [w, { seen: 2, wrong: 2, lastWasWrong: true }])), lastQuizIds: [], cards: {} }) as ProgressDoc;

describe("plural", () => {
  it.each([[1, "1 otázka"], [2, "2 otázky"], [4, "4 otázky"], [5, "5 otázek"], [0, "0 otázek"]] as const)("%s", (n, text) => {
    expect(plural(n, QUESTIONS)).toBe(text);
  });
});

describe("recommend", () => {
  const les = topic("les", 27, iso(3));
  const mat = topic("mat", 49);
  it("prefers the upcoming test with mistakes", () => {
    const r = recommend([mat, les], { les: progress(["les1", "les2"]), mat: progress(["mat1"]) });
    expect(r).toMatchObject({ mode: "mistakes", mistakes: 2, examInDays: 3, byParent: false });
    expect(r?.topic.id).toBe("les");
  });
  it("offers normal practice without mistakes and keeps topics without a date", () => {
    const r = recommend([mat], {});
    expect(r).toMatchObject({ mode: "learn", examInDays: null });
  });
  it("follows the parent's prepared revision", () => {
    const r = recommend([mat, les], { les: progress(["les1"]) }, { topicId: "mat", mode: "learn", setAt: new Date().toISOString() });
    expect(r?.topic.id).toBe("mat");
    expect(r?.byParent).toBe(true);
  });
  it("ignores an old prepared revision", () => {
    const r = recommend([mat, les], {}, { topicId: "mat", mode: "learn", setAt: "2020-01-01T00:00:00Z" });
    expect(r?.topic.id).toBe("les");
  });
  it("counts mistakes only for existing questions and the real quiz length", () => {
    expect(mistakesIn(les, progress(["les1", "gone"]))).toBe(1);
    expect(quizCounts(les, null, { min: 10, max: 15 }).learn).toBe(15);
    expect(quizCounts(topic("x", 4), null, { min: 10, max: 15 }).learn).toBe(4);
  });
  it("writes days in Czech", () => {
    expect([0, 1, 3, 7].map(inDaysText)).toEqual(["dnes", "zítra", "za 3 dny", "za 7 dní"]);
  });
});
