import { describe, expect, it } from "vitest";
import { dayState, habitStats, mondayOf, newlyUnlocked, nextMilestone, notesOf, pianoPreset, planOf, pragueDate, reachedGoal, weekProgress, weekView, weekday, type HabitLog } from "../src/habits.js";

const h = pianoPreset("student-a", "2026-12-09", true); // Wednesday
const log = (date: string, p: Partial<HabitLog> = {}): HabitLog => ({ habitId: "h", date, home: "done", by: "child", updatedAt: "x", ...p });
const map = (ls: HabitLog[]) => new Map(ls.map((l) => [l.date, l]));

describe("habits", () => {
  it("Prague date and Monday-based weeks", () => {
    expect(pragueDate(new Date("2026-12-12T23:30:00Z"))).toBe("2026-12-13"); // after midnight in Prague
    expect(weekday("2026-12-14")).toBe(1);
    expect(weekday("2026-12-13")).toBe(7);
    expect(mondayOf("2026-12-13")).toBe("2026-12-07");
  });
  it("plan: before start, Wednesday club, exceptions", () => {
    expect(planOf(h, "2026-12-08")).toBe("before");
    expect(planOf(h, "2026-12-09")).toBe("club");
    expect(planOf(h, "2026-12-10")).toBe("home");
    expect(planOf({ ...h, exceptions: { "2026-12-10": "vacation", "2026-12-16": "no-club" } }, "2026-12-10")).toBe("excused");
    expect(planOf({ ...h, exceptions: { "2026-12-16": "no-club" } }, "2026-12-16")).toBe("free");
  });
  it("no automatic missed days, club is never auto-attended, explicit 'not' differs from no record", () => {
    expect(dayState(h, undefined, "2026-12-10", "2026-12-12")).toBe("missed-unrecorded");
    expect(dayState(h, undefined, "2026-12-09", "2026-12-12")).toBe("club-day");
    expect(dayState(h, log("2026-12-09", { home: undefined, club: "attended" }), "2026-12-09", "2026-12-12")).toBe("club-attended");
    expect(dayState(h, log("2026-12-11", { home: "not" }), "2026-12-11", "2026-12-12")).toBe("not");
    expect(dayState(h, undefined, "2026-12-12", "2026-12-12")).toBe("pending");
    expect(dayState(h, undefined, "2026-12-13", "2026-12-12")).toBe("future");
    expect(dayState(h, undefined, "2026-12-07", "2026-12-12")).toBe("before");
  });
  it("week progress counts only planned home days after the start", () => {
    // week 7.–13. 12., start Wed 9.: planned home Thu–Sun = 4
    const p = weekProgress(h, map([log("2026-12-10"), log("2026-12-11")]), "2026-12-12");
    expect(p).toMatchObject({ done: 2, planned: 4 });
    expect(p.praise).toBe("Pěkně rozehraný týden.");
    const full = weekProgress(h, map(["2026-12-14", "2026-12-15", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"].map((d) => log(d))), "2026-12-20");
    expect(full).toMatchObject({ done: 6, planned: 6, praise: "Hudební týden na jedničku." });
    expect(weekProgress(h, map(["2026-12-14", "2026-12-15", "2026-12-17", "2026-12-18", "2026-12-19"].map((d) => log(d))), "2026-12-20").praise).toBe("Skvělá pravidelnost.");
  });
  it("week view: 7 days Monday to Sunday", () => {
    const w = weekView(h, map([]), "2026-12-12");
    expect(w.map((d) => d.date)).toEqual(["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"]);
  });
  it("stats exclude future, excused and club days; exact and approximate minutes apart", () => {
    const hh = { ...h, exceptions: { "2026-12-11": "sick" as const } };
    const s = habitStats(hh, [log("2026-12-10", { minutes: 12 }), log("2026-12-12", { cat: "5" }), log("2026-12-09", { home: undefined, club: "attended" })], "2026-12-01", "2026-12-31", "2026-12-12");
    expect(s).toMatchObject({ plannedHome: 2, doneHome: 2, clubsAttended: 1, exactMinutes: 12, exactCount: 1, approxMinutes: 5, approxCount: 1, averageExact: 12, regularity: 1 });
  });
  it("goal vs activity", () => {
    expect(reachedGoal(h, log("x", { cat: "lt5" }))).toBe(false);
    expect(reachedGoal(h, log("x", { minutes: 7 }))).toBe(true);
    expect(reachedGoal(h, log("x"))).toBeNull();
  });
  it("notes and milestones, kept after corrections", () => {
    const ls = ["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14"].map((d) => log(d));
    expect(notesOf(ls)).toBe(5);
    expect(newlyUnlocked(5, {})).toEqual(["prvni-noticka", "hudebni-seminko"]);
    expect(newlyUnlocked(4, { "prvni-noticka": "x", "hudebni-seminko": "y" })).toEqual([]);
    expect(nextMilestone(5)).toMatchObject({ left: 5 });
    expect(nextMilestone(100)).toBeNull();
  });
});

import { milestonesOf, ukulelePreset, UKULELE_MILESTONES } from "../src/index.js";
describe("ukulele", () => {
  const u = ukulelePreset("student-a", "2026-12-14", true);
  it("practice on Monday and Friday, other days free, no club", () => {
    expect(planOf(u, "2026-12-14")).toBe("home"); // Monday
    expect(planOf(u, "2026-12-18")).toBe("home"); // Friday
    for (const d of ["2026-12-15", "2026-12-16", "2026-12-17", "2026-12-19", "2026-12-20"]) expect(planOf(u, d)).toBe("free");
  });
  it("own milestones with the same counts as the piano", () => {
    expect(milestonesOf(u)).toBe(UKULELE_MILESTONES);
    expect(milestonesOf(pianoPreset("s", "2026-12-14", true)).map((m) => m.at)).toEqual(UKULELE_MILESTONES.map((m) => m.at));
    expect(newlyUnlocked(1, {}, milestonesOf(u))).toEqual(["uk-prvni-akord"]);
    expect(nextMilestone(1, milestonesOf(u))?.m.name).toBe("Hudební semínko");
    expect(u.words?.done).toBe("Dnes jsem hrála");
  });
  it("two practices in a week fulfil it", () => {
    const logs = new Map([["2026-12-14", { habitId: "u", date: "2026-12-14", home: "done" as const, by: "child" as const, updatedAt: "" }], ["2026-12-18", { habitId: "u", date: "2026-12-18", home: "done" as const, by: "child" as const, updatedAt: "" }]]);
    expect(weekProgress(u, logs, "2026-12-18")).toMatchObject({ done: 2, planned: 2, praise: "Hudební týden na jedničku." });
  });
});
