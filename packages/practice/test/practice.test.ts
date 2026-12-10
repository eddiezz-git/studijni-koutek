import { describe, expect, it } from "vitest";
import {
  PROFILE_OLDER,
  PROFILE_YOUNG,
  arrangeOptions,
  dueAt,
  isDue,
  isMastered,
  mistakeIds,
  quizLength,
  reviewCard,
  seededRng,
  selectQuestions,
  starsFor,
  type QuestionStats,
} from "../src/index.js";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `q${i + 1}`);
const NOW = new Date("2026-12-10T12:00:00Z");

describe("quizLength", () => {
  const unlimited = { minQuestions: 0, maxQuestions: 100 };
  it("follows the reference rules", () => {
    expect(quizLength(5, unlimited)).toBe(5);
    expect(quizLength(7, unlimited)).toBe(7);
    expect(quizLength(8, unlimited)).toBe(6);
    expect(quizLength(10, unlimited)).toBe(7);
    expect(quizLength(15, unlimited)).toBe(11);
    expect(quizLength(16, unlimited)).toBe(10);
    expect(quizLength(20, unlimited)).toBe(12);
    expect(quizLength(40, unlimited)).toBe(15);
  });
  it("clamps by the child's profile", () => {
    expect(quizLength(20, PROFILE_YOUNG)).toBe(8);
    expect(quizLength(3, PROFILE_YOUNG)).toBe(3);
    expect(quizLength(12, PROFILE_OLDER)).toBe(10);
    expect(quizLength(40, PROFILE_OLDER)).toBe(15);
  });
  it("handles an empty bank", () => {
    expect(quizLength(0, PROFILE_OLDER)).toBe(0);
  });
});

describe("selectQuestions", () => {
  it("returns the right number of unique ids", () => {
    const picked = selectQuestions(ids(20), {}, { profile: PROFILE_OLDER, rng: seededRng(1), now: NOW });
    expect(picked).toHaveLength(12);
    expect(new Set(picked).size).toBe(12);
  });

  it("includes at least 40 % questions not used in the last quiz", () => {
    const stats: Record<string, QuestionStats> = {};
    ids(20).slice(0, 12).forEach((id) => (stats[id] = { timesSeen: 1, timesWrong: 1, lastWasWrong: true, inLastQuiz: true, lastSeenAt: NOW.toISOString() }));
    for (let seed = 1; seed <= 20; seed++) {
      const picked = selectQuestions(ids(20), stats, { profile: PROFILE_OLDER, rng: seededRng(seed), now: NOW });
      const fresh = picked.filter((id) => !stats[id]?.inLastQuiz).length;
      expect(fresh).toBeGreaterThanOrEqual(Math.ceil(picked.length * 0.4));
    }
  });

  it("prefers previously wrong questions among repeated ones", () => {
    const stats: Record<string, QuestionStats> = {};
    ids(10).forEach((id, i) => {
      stats[id] = { timesSeen: 3, timesWrong: i < 3 ? 3 : 0, lastWasWrong: i < 3, inLastQuiz: true, lastSeenAt: NOW.toISOString() };
    });
    const picked = selectQuestions(ids(10), stats, { profile: { minQuestions: 3, maxQuestions: 3 }, rng: seededRng(7), now: NOW });
    expect(picked.sort()).toEqual(["q1", "q2", "q3"]);
  });

  it("randomizes order between seeds", () => {
    const a = selectQuestions(ids(7), {}, { profile: PROFILE_OLDER, rng: seededRng(1), now: NOW });
    const b = selectQuestions(ids(7), {}, { profile: PROFILE_OLDER, rng: seededRng(2), now: NOW });
    expect(a.sort()).toEqual(b.sort());
    expect(selectQuestions(ids(7), {}, { profile: PROFILE_OLDER, rng: seededRng(1), now: NOW }))
      .not.toEqual(selectQuestions(ids(7), {}, { profile: PROFILE_OLDER, rng: seededRng(2), now: NOW }));
  });

  it("supports a forced count for the mistakes mode", () => {
    const stats: Record<string, QuestionStats> = { q2: { timesSeen: 1, timesWrong: 1, lastWasWrong: true }, q5: { timesSeen: 2, timesWrong: 1, lastWasWrong: true } };
    const mistakes = mistakeIds(stats);
    expect(mistakes.sort()).toEqual(["q2", "q5"]);
    expect(selectQuestions(mistakes, stats, { profile: PROFILE_OLDER, rng: seededRng(3), count: mistakes.length })).toHaveLength(2);
  });
});

describe("arrangeOptions", () => {
  const options = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
  it("keeps all options and reports the correct position", () => {
    const r = arrangeOptions(options, ["c"], seededRng(5));
    expect(r.options.map((o) => o.id).sort()).toEqual(["a", "b", "c", "d"]);
    expect(r.options[r.correctPositions[0]!]!.id).toBe("c");
  });
  it("avoids a third correct answer in a row at the same position", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const r = arrangeOptions(options, ["a"], seededRng(seed), [2, 2]);
      expect(r.correctPositions[0]).not.toBe(2);
    }
  });
});

describe("starsFor", () => {
  it("uses percent thresholds for the older child", () => {
    expect(starsFor({ correct: 9, total: 10 }, "percent")).toBe(3);
    expect(starsFor({ correct: 8, total: 10 }, "percent")).toBe(2);
    expect(starsFor({ correct: 3, total: 4 }, "percent")).toBe(2);
    expect(starsFor({ correct: 5, total: 10 }, "percent")).toBe(1);
    expect(starsFor({ correct: 4, total: 10 }, "percent")).toBe(0);
  });
  it("never gives zero to the younger child for a finished quiz", () => {
    expect(starsFor({ correct: 0, total: 5 }, "per-correct")).toBe(1);
    expect(starsFor({ correct: 4, total: 5 }, "per-correct")).toBe(5);
  });
});

describe("Leitner boxes", () => {
  it("moves up on success and back to box 1 on failure", () => {
    let s = { box: 1 };
    s = reviewCard(s, true, NOW);
    expect(s.box).toBe(2);
    s = reviewCard(s, false, NOW);
    expect(s.box).toBe(1);
  });
  it("caps at box 5 and marks mastery", () => {
    let s = { box: 5 };
    s = reviewCard(s, true, NOW);
    expect(s.box).toBe(5);
    expect(isMastered(s)).toBe(true);
  });
  it("computes due dates from the interval", () => {
    const s = reviewCard({ box: 2 }, true, NOW); // box 3 -> 4 days
    expect(dueAt(s)!.toISOString()).toBe("2026-12-14T12:00:00.000Z");
    expect(isDue(s, new Date("2026-12-13T12:00:00Z"))).toBe(false);
    expect(isDue(s, new Date("2026-12-14T12:00:00Z"))).toBe(true);
    expect(isDue(undefined, NOW)).toBe(true);
  });
});
