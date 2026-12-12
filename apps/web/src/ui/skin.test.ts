import { describe, expect, it } from "vitest";
import { TEXT, answerLine, resultLine, skinOf } from "./skin";

describe("skin", () => {
  it("defaults to classic", () => {
    expect(skinOf(undefined)).toBe("classic");
    expect(skinOf("magic")).toBe("magic");
  });
  it("magic lines only for the magic skin, picked by result", () => {
    expect(resultLine("classic", 5, 5)).toBeNull();
    expect(resultLine("magic", 5, 5)).toMatch(/Mistrovské|Bezchybně|Všechno správně|Dokonalé|Sto procent/);
    expect(resultLine("magic", 1, 5)).toMatch(/obočí|zrádné|kotlíkem|Hůlka/);
    expect(answerLine("magic", true, false)).toBe("Kouzlo se povedlo ✨");
    expect(TEXT.magic.animals.length).toBe(TEXT.classic.animals.length);
  });
});
