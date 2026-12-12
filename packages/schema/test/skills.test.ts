import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { bumpRevisions, validatePackage, validatePackageText } from "../src/index.js";

const read = (f: string) => readFileSync(fileURLToPath(new URL(`../../../fixtures/${f}`, import.meta.url)), "utf8");

describe("skills in packages (ADR-019)", () => {
  it("skills sample is valid and keeps learning metadata", () => {
    const r = validatePackageText(read("package-skills-sample.json"));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const t = r.data.topics[0]!;
    expect(t.skills.map((s) => s.id)).toEqual(["mat-mala-nasobilka", "mat-nasobeni-s-nulami"]);
    const q3 = t.questions.find((q) => q.id === "q3")!;
    expect(q3.hints).toHaveLength(3);
    expect(q3.mistakes?.[0]?.answer).toBe("240");
  });
  it("old packages without skills still validate", () => {
    const r = validatePackageText(read("package-sample.json"));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.topics[0]!.skills).toEqual([]);
  });
  it("unknown skill ids and variants are errors", () => {
    const raw = JSON.parse(read("package-skills-sample.json"));
    raw.topics[0].questions[0].skillId = "mat-neexistuje";
    raw.topics[0].questions[1].variantOf = "q99";
    const r = validatePackage(raw);
    expect(r.ok).toBe(false);
  });
  it("adding a skill or hints later keeps the question revision", () => {
    const old = [{ id: "q1", rev: 3, type: "true-false", prompt: "x", answer: { correct: true } }] as never;
    const next = [{ id: "q1", rev: 3, type: "true-false", prompt: "x", answer: { correct: true }, skillId: "pri-les", hints: ["h"] }] as never;
    expect(bumpRevisions(old, next)[0]!.rev).toBe(3);
  });
});
