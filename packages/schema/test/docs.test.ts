import { describe, expect, it } from "vitest";
import { bumpRevisions, type Question } from "../src/index.js";

const q = (id: string, prompt: string, rev = 1): Question => ({ id, rev, type: "true-false", prompt, answer: { correct: true } });

describe("bumpRevisions", () => {
  it("keeps rev for unchanged questions and bumps changed ones", () => {
    const out = bumpRevisions([q("q1", "A", 2), q("q2", "B", 1)], [q("q1", "A", 1), q("q2", "B změněno", 1), q("q3", "C", 1)]);
    expect(out.map((x) => [x.id, x.rev])).toEqual([["q1", 2], ["q2", 2], ["q3", 1]]);
  });
});
