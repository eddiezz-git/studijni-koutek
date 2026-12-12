import { describe, expect, it } from "vitest";
import { outOf } from "./plural";

describe("outOf", () => {
  it("uses z/ze and genitive", () => {
    expect(outOf(2, 3)).toBe("2 ze 3 otázek");
    expect(outOf(4, 5)).toBe("4 z 5 otázek");
    expect(outOf(1, 1)).toBe("1 z 1 otázky");
    expect(outOf(6, 14)).toBe("6 ze 14 otázek");
  });
});
