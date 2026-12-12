import { describe, expect, it } from "vitest";
import { mastery, supportOf, type MasteryEvent } from "../src/mastery.js";

const ev = (q: string, d: string, o: "c" | "x" = "c", h = 0, k = 2): MasteryEvent => ({ q, d, o, h, k });

describe("mastery", () => {
  it("no data and few data", () => {
    expect(mastery([]).level).toBe(0);
    const s = mastery([ev("a", "2026-12-01")]);
    expect(s.level).toBe(1);
    expect(s.fewData).toBe(true);
  });
  it("repeating one question never reaches Umím", () => {
    const e = Array.from({ length: 12 }, (_, i) => ev("a", `2026-12-${String(i + 1).padStart(2, "0")}`));
    expect(mastery(e).level).toBe(1); // only 1 distinct question: not even Rostu
  });
  it("Rostu with basics, Umím with independent distinct questions on two days", () => {
    expect(mastery([ev("a", "2026-12-01"), ev("b", "2026-12-01", "c", 2), ev("c", "2026-12-01", "x")]).level).toBe(2);
    const umim = [ev("a", "2026-12-01"), ev("b", "2026-12-01"), ev("c", "2026-12-02"), ev("d", "2026-12-02")];
    expect(mastery(umim).level).toBe(3);
  });
  it("hints count less: same answers with strong help stay at Rostu", () => {
    const e = ["a", "b", "c", "d"].map((q, i) => ev(q, `2026-12-0${i + 1}`, "c", 3));
    expect(mastery(e).level).toBe(2);
  });
  it("Mám zvládnuto needs spaced independent success", () => {
    const base = ["a", "b", "c", "d", "e"].map((q, i) => ev(q, `2026-12-0${i % 3 + 1}`));
    expect(mastery(base).level).toBe(3); // days 1–3 only, gap 2
    expect(mastery([...base, ev("f", "2026-12-08")]).level).toBe(4);
  });
  it("one error does not drop a reached level", () => {
    const e = ["a", "b", "c", "d"].map((q, i) => ev(q, `2026-12-0${(i % 2) + 1}`));
    const s1 = mastery(e);
    expect(s1.level).toBe(3);
    const s2 = mastery([...e, ev("e", "2026-12-03", "x")], s1);
    expect(s2.level).toBe(3);
  });
  it("many errors lower one step at a time, peak stays, refresh is suggested", () => {
    const good = ["a", "b", "c", "d"].map((q, i) => ev(q, `2026-12-0${(i % 2) + 1}`));
    const s1 = mastery(good);
    const bad = [...good, ...["a", "b", "c", "d", "e"].map((q) => ev(q, "2026-12-05", "x"))];
    const s2 = mastery(bad, s1);
    expect(s2.level).toBe(2);
    expect(s2.peak).toBe(3);
    expect(s2.needsRefresh).toBe(true);
  });
  it("support categories", () => {
    expect(supportOf(true, 0)).toBe("independent");
    expect(supportOf(true, 1)).toBe("light");
    expect(supportOf(true, 3)).toBe("strong");
    expect(supportOf(true, 4)).toBe("solution");
    expect(supportOf(false, 0)).toBe("notYet");
  });
});
