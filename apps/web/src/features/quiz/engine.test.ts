import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { seededRng } from "@sk/practice";
import { validatePackage } from "@sk/schema";
import { applyAttempt, buildQuiz, gradeItem, summarize } from "./engine";

const pkg = validatePackage(JSON.parse(readFileSync(fileURLToPath(new URL("../../../../../fixtures/package-sample.json", import.meta.url)), "utf8")));
if (!pkg.ok) throw new Error("fixture invalid");
const questions = pkg.data.topics[0]!.questions;
const NOW = new Date("2026-12-10T12:00:00Z");

describe("quiz engine", () => {
  it("builds a quiz with arranged options", () => {
    const plan = buildQuiz(questions, null, "test", { min: 5, max: 8 }, seededRng(1), NOW);
    expect(plan.items).toHaveLength(4);
    const choice = plan.items.find((i) => i.question.type === "single-choice")!;
    expect(choice.optionOrder?.slice().sort()).toEqual(["a", "b", "c"]);
  });

  it("grades, summarizes and updates progress", () => {
    const plan = buildQuiz(questions, null, "test", { min: 5, max: 8 }, seededRng(2), NOW);
    const answers = plan.items.map((item) => {
      const q = item.question;
      if (q.type === "single-choice") return gradeItem(item, { kind: "choice", selected: ["b"] }).answer;
      if (q.type === "true-false") return gradeItem(item, { kind: "boolean", value: false }).answer;
      if (q.type === "numeric") return gradeItem(item, { kind: "text", value: "1,5" }).answer;
      return gradeItem(item, { kind: "text", value: "jmenovatel" }).answer;
    });
    const s = summarize(answers, "percent");
    expect(s).toMatchObject({ correct: 3, total: 4, review: 0, percent: 75, stars: 2 });

    const p = applyAttempt(null, "student-a", answers, s.percent, NOW);
    expect(p.questions.q2).toMatchObject({ seen: 1, wrong: 1, lastWasWrong: true });
    expect(p.lastQuizIds).toHaveLength(4);
    expect(p.attempts).toBe(1);

    const mistakes = buildQuiz(questions, p, "mistakes", { min: 5, max: 8 }, seededRng(3), NOW);
    expect(mistakes.items.map((i) => i.question.id)).toEqual(["q2"]);
  });

  it("excludes review answers from percent and stars", () => {
    const answers = [
      { questionId: "a", rev: 1, type: "open" as const, prompt: "", response: "", expected: "", outcome: "review" as const },
      { questionId: "b", rev: 1, type: "numeric" as const, prompt: "", response: "1", expected: "1", outcome: "correct" as const },
    ];
    expect(summarize(answers, "per-correct")).toMatchObject({ correct: 1, total: 2, review: 1, percent: 100, stars: 2 });
  });
});
