import { describe, expect, it, vi } from "vitest";
vi.mock("../firebase", () => ({ db: {} }));
import { todayIso, totalStars } from "./rewards";
import type { AttemptDoc, DailyDoc } from "@sk/schema";

const at = (iso: string, stars: number) => ({ stars, finishedAt: { toDate: () => new Date(iso) } }) as unknown as AttemptDoc;
const day = (date: string) => ({ date, topicId: "t", attemptId: "a", at: null }) as DailyDoc;

describe("totalStars", () => {
  it("keeps old attempt stars when there is no daily star yet", () => {
    expect(totalStars([at("2026-12-01T10:00:00", 3), at("2026-12-02T10:00:00", 2)], [])).toEqual({ total: 5, legacy: 5, daily: 0 });
  });
  it("counts attempt stars only before the first daily star, then one per day", () => {
    const r = totalStars([at("2026-12-01T10:00:00", 3), at("2026-12-12T10:00:00", 4), at("2026-12-13T10:00:00", 4)], [day("2026-12-12"), day("2026-12-13")]);
    expect(r).toEqual({ total: 5, legacy: 3, daily: 2 });
  });
  it("uses the local date", () => {
    expect(todayIso(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
  });
});
