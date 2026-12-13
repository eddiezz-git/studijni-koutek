import { describe, expect, it } from "vitest";
import type { TopicDoc } from "@sk/schema";
import { GAMES, availability, buildGame, effectiveLearning, gameById, materialOf, profileOfGrade, seededRng, skillAnswers, type GameTopic } from "../src/index.js";

const topic = (extra: Partial<TopicDoc> = {}): GameTopic => ({
  id: "t1", title: "Farm animals", subject: "anglictina", grade: 1, lang: "en", difficulty: 1,
  notes: [], flashcards: [], questions: [],
  ...extra,
});
const farm = topic({
  categories: [{ id: "farm", title: "Na farmě" }, { id: "wild", title: "V lese" }],
  learningItems: [
    { id: "cow", term: "cow", translation: "kráva", emoji: "🐄", categoryIds: ["farm"] },
    { id: "horse", term: "horse", translation: "kůň", emoji: "🐎", categoryIds: ["farm"] },
    { id: "dog", term: "dog", translation: "pes", emoji: "🐕", categoryIds: ["farm"] },
    { id: "fox", term: "fox", translation: "liška", emoji: "🦊", categoryIds: ["wild"] },
    { id: "deer", term: "deer", translation: "jelen", emoji: "🦌", categoryIds: ["wild"] },
    { id: "owl", term: "owl", translation: "sova", emoji: "🦉", categoryIds: ["wild"], minGrade: 3 },
  ],
});
const forest = topic({
  subject: "prirodoveda", lang: "cs", grade: 4,
  flashcards: [
    { id: "f1", front: "Dub", back: "žalud" }, { id: "f2", front: "Buk", back: "bukvice" },
    { id: "f3", front: "Smrk", back: "šiška" }, { id: "f4", front: "Líska", back: "lískový oříšek" },
    { id: "f5", front: "Jedle", back: "šiška" }, { id: "f6", front: "Modřín", back: "opadavý jehličnan" },
  ],
  questions: [
    { id: "q1", rev: 1, type: "true-false", prompt: "Modřín na zimu opadává.", answer: { correct: true } },
    { id: "q2", rev: 1, type: "true-false", prompt: "Plodem dubu je bukvice.", answer: { correct: false }, explanation: "Plodem dubu je žalud." },
    { id: "q3", rev: 1, type: "true-false", prompt: "Smrk je jehličnan.", answer: { correct: true } },
    { id: "q4", rev: 1, type: "true-false", prompt: "Buk je jehličnan.", answer: { correct: false } }, { id: "q5", rev: 1, type: "true-false", prompt: "Jedle má šišky.", answer: { correct: true } },
  ],
  sequences: [{ id: "patra", title: "Lesní patra", items: ["mechové", "bylinné", "keřové", "stromové"] }],
});

const ctx = (t: GameTopic, grade: number, settings = {}) => ({ access: true, grade, subject: t.subject, learning: effectiveLearning(grade, settings), material: materialOf(t, grade), voice: true });
const menu = (t: GameTopic, grade: number, settings = {}) => GAMES.filter((g) => availability(g, ctx(t, grade, settings)).ok).map((g) => g.id);

describe("profiles", () => {
  it("by grade", () => {
    expect(profileOfGrade(1)).toBe("objevitel");
    expect(profileOfGrade(4)).toBe("badatel");
    expect(profileOfGrade(7)).toBe("student");
  });
  it("tasks follow profile and length", () => {
    expect(effectiveLearning(1, undefined).tasks).toBe(6);
    expect(effectiveLearning(4, undefined).tasks).toBe(10);
    expect(effectiveLearning(4, { length: "short" }).tasks).toBe(7);
    expect(effectiveLearning(1, { tasks: 20 }).tasks).toBe(8);
  });
});

describe("material", () => {
  it("drops ambiguous pairs and items outside the grade", () => {
    const m = materialOf(forest, 4);
    expect(m.pairs.map((p) => p.a)).toEqual(["Dub", "Buk", "Líska", "Modřín"]);
    expect(materialOf(farm, 1).pairs).toHaveLength(5);
    expect(materialOf(farm, 4).pairs).toHaveLength(6);
  });
  it("statements from true-false questions", () => {
    expect(materialOf(forest, 4).statements.map((s) => s.key)).toEqual(["q:q1", "q:q2", "q:q3", "q:q5"]);
  });
});

describe("availability", () => {
  it("younger child gets picture games, not the older ones", () => {
    const g = menu(farm, 1);
    expect(g).toEqual(expect.arrayContaining(["pexeso-obrazky", "dvojice", "trideni-jednoduche"]));
    expect(g).not.toContain("pexeso-znalosti");
    expect(g).not.toContain("trideni");
  });
  it("older child does not get games for beginning readers by default", () => {
    const g = menu(farm, 4);
    expect(g).not.toContain("pexeso-obrazky");
    expect(g).not.toContain("dvojice");
    expect(g).toEqual(expect.arrayContaining(["pexeso-znalosti", "souvislosti", "trideni"]));
  });
  it("a basic subject level opens the optional younger games", () => {
    expect(menu(farm, 4, { subjects: { anglictina: "basic" } })).toContain("pexeso-obrazky");
  });
  it("parent switches win", () => {
    expect(menu(farm, 4, { games: { "pexeso-obrazky": "on" } })).toContain("pexeso-obrazky");
    expect(menu(farm, 1, { games: { dvojice: "off" } })).not.toContain("dvojice");
  });
  it("missing data hides the game", () => {
    const r = availability(gameById("seradit")!, ctx(farm, 1));
    expect(r).toEqual({ ok: false, reason: "data", amount: 0 });
    expect(menu(forest, 4)).toEqual(expect.arrayContaining(["pravda-lez", "seradit", "souvislosti"]));
    expect(menu(forest, 4)).not.toContain("trideni");
  });
  it("no access or not ready", () => {
    expect(availability(gameById("pexeso-obrazky")!, { ...ctx(farm, 1), access: false })).toMatchObject({ ok: false, reason: "no-access" });
  });
});

describe("build", () => {
  it("pexeso has two cards per pair", () => {
    const r = buildGame("pexeso-obrazky", materialOf(farm, 1), effectiveLearning(1, {}), "anglictina", seededRng(1));
    expect(r?.kind).toBe("pexeso");
    if (r?.kind === "pexeso") expect(r.cards.length).toBe(r.pairs.length * 2);
  });
  it("pairs boards have at least three pairs", () => {
    const r = buildGame("souvislosti", materialOf(forest, 4), effectiveLearning(4, {}), "prirodoveda", seededRng(2));
    expect(r?.kind).toBe("pairs");
    if (r?.kind === "pairs") for (const b of r.boards) expect(b.pairs.length).toBeGreaterThanOrEqual(3);
  });
  it("sort round puts each item into one category", () => {
    const r = buildGame("trideni-jednoduche", materialOf(farm, 1), effectiveLearning(1, {}), "anglictina", seededRng(3));
    if (r?.kind !== "sort") throw new Error("sort");
    expect(r.round.categories).toHaveLength(2);
    expect(r.round.items.every((i) => r.round.categories.some((c) => c.id === i.categoryId))).toBe(true);
  });
  it("same seed, same game", () => {
    const a = buildGame("pravda-lez", materialOf(forest, 4), effectiveLearning(4, {}), "prirodoveda", seededRng(9));
    const b = buildGame("pravda-lez", materialOf(forest, 4), effectiveLearning(4, {}), "prirodoveda", seededRng(9));
    expect(a).toEqual(b);
  });
});

describe("evidence", () => {
  const a = [{ key: "k", prompt: "p", response: "r", expected: "e", first: true, tries: 1, hint: 0 }];
  it("pexeso does not reach the skills, 50:50 counts with support", () => {
    expect(skillAnswers("practice", a)).toEqual([]);
    expect(skillAnswers("weak", a)[0]!.hint).toBe(1);
    expect(skillAnswers("strong", a)[0]!.hint).toBe(0);
  });
});

import { applyGame, emptyStats, gameChallengeText, itemState, mixItems } from "../src/index.js";
describe("adaptive mix", () => {
  const items = Array.from({ length: 20 }, (_, i) => ({ key: `k${i}`, skillId: "s" }));
  const bucket = (x: { key: string }) => ({ bucket: (["problem", "consolidate", "mastered", "new"] as const)[Number(x.key.slice(1)) % 4]! });
  it("recommended mix is 40/30/20/10", () => {
    const picked = mixItems(items, 10, "doporuceno", bucket, seededRng(1));
    const c = (b: string) => picked.filter((x) => bucket(x).bucket === b).length;
    expect([c("problem"), c("consolidate"), c("mastered"), c("new")]).toEqual([4, 3, 2, 1]);
  });
  it("missing problem items are filled from the other buckets", () => {
    const few = items.filter((x) => bucket(x).bucket !== "problem");
    expect(mixItems(few, 10, "doporuceno", bucket, seededRng(2))).toHaveLength(10);
  });
  it("only weak items in 'nejde'", () => {
    expect(mixItems(items, 20, "nejde", bucket, seededRng(3)).every((x) => ["problem", "consolidate"].includes(bucket(x).bucket))).toBe(true);
  });
  it("item history beats the skill", () => {
    const skills = new Map([["s", { id: "s", title: "S", level: 3, peak: 3, events: [{ q: "t/dvojice:i:cow", d: "2026-12-10", o: "x" as const, h: 0 }] }]]);
    expect(itemState("i:cow", "s", skills, "2026-12-13").bucket).toBe("problem");
    expect(itemState("i:pig", "s", skills, "2026-12-13").bucket).not.toBe("new");
    expect(itemState("i:pig", "x", skills, "2026-12-13").bucket).toBe("new");
  });
});

describe("badges and records", () => {
  it("badge once, only for the profile", () => {
    let s = emptyStats();
    const play = (gameId: string, first: number, total: number, profile: "objevitel" | "badatel") => {
      const r = applyGame(s, { gameId, subject: "anglictina", answers: Array.from({ length: total }, (_, i) => ({ first: i < first })), mastered: [], profile, today: "2026-12-13" });
      s = r.stats;
      return r;
    };
    for (const id of ["pexeso-obrazky", "dvojice", "obrazky", "pismena"]) expect(play(id, 3, 4, "objevitel").newBadges.map((b) => b.id)).not.toContain("maly-objevitel");
    expect(play("slabiky", 3, 4, "objevitel").newBadges.map((b) => b.id)).toContain("maly-objevitel");
    expect(play("poslech", 3, 4, "objevitel").newBadges.map((b) => b.id)).not.toContain("maly-objevitel");
    expect(play("pexeso-obrazky", 3, 4, "badatel").newBadges.map((b) => b.id)).not.toContain("kamarad-zviratek");
  });
  it("personal record for the older child", () => {
    let s = emptyStats();
    s = applyGame(s, { gameId: "trideni", subject: "prirodoveda", answers: Array.from({ length: 10 }, (_, i) => ({ first: i < 6 })), mastered: [], profile: "badatel", today: "d" }).stats;
    const r = applyGame(s, { gameId: "trideni", subject: "prirodoveda", answers: Array.from({ length: 10 }, (_, i) => ({ first: i < 9 })), mastered: [], profile: "badatel", today: "d" });
    expect(r.record).toEqual({ before: 60, now: 90 });
  });
  it("challenge text by profile", () => {
    expect(gameChallengeText({ profile: "objevitel", guide: "🐰", gameTitle: "Pexeso", topicTitle: "Farm animals", subject: "anglictina", examInDays: null, count: 5 })).toBe("Pomůžeš zajíčkovi? Pexeso: Farm animals.");
    expect(gameChallengeText({ profile: "badatel", guide: "🦊", gameTitle: "Seřaď správně", topicTitle: "Les", subject: "prirodoveda", examInDays: 3, count: 1 })).toContain("Za 3 dny tě čeká písemka");
  });
});
