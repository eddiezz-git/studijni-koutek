import { describe, expect, it } from "vitest";
import { equals, parseCzechNumber, rational } from "../src/index.js";

function value(input: string) {
  const r = parseCzechNumber(input);
  if (r.kind !== "ok") throw new Error(`${input} -> ${r.kind}`);
  return r.value;
}

describe("parseCzechNumber", () => {
  it.each([
    ["15", 15n, 1n],
    ["1,5", 3n, 2n],
    ["1.5", 3n, 2n],
    [",5", 1n, 2n],
    ["-3", -3n, 1n],
    ["−3", -3n, 1n],
    ["– 3", -3n, 1n],
    ["+7", 7n, 1n],
    ["1/2", 1n, 2n],
    ["3 / 2", 3n, 2n],
    ["-1/2", -1n, 2n],
    ["1 1/2", 3n, 2n],
    ["1 330", 1330n, 1n],
    ["12 500,25", 1250025n, 100n],
    ["0,50", 1n, 2n],
    ["2.25", 9n, 4n],
  ])("%s", (input, n, d) => {
    expect(equals(value(input), rational(n, d))).toBe(true);
  });

  it("keeps 1,5 and 15 apart", () => {
    expect(equals(value("1,5"), value("15"))).toBe(false);
  });

  it("keeps -3 and 3 apart", () => {
    expect(equals(value("-3"), value("3"))).toBe(false);
  });

  it("keeps 1/2 and 12 apart", () => {
    expect(equals(value("1/2"), value("12"))).toBe(false);
  });

  it("treats 0,5 and 1/2 as equal values", () => {
    expect(equals(value("0,5"), value("1/2"))).toBe(true);
  });

  it("reports the written form", () => {
    expect(parseCzechNumber("1/2")).toMatchObject({ form: "fraction" });
    expect(parseCzechNumber("0,5")).toMatchObject({ form: "decimal" });
    expect(parseCzechNumber("2")).toMatchObject({ form: "integer" });
    expect(parseCzechNumber("1 1/2")).toMatchObject({ form: "mixed" });
  });

  it.each(["1.500", "12.000", "1.330,5", "15.", "15,"])("%s is ambiguous", (input) => {
    expect(parseCzechNumber(input).kind).toBe("ambiguous");
  });

  it.each(["abc", "1/0", "1 2", "--3", "1,5,5", "12 34"])("%s is invalid", (input) => {
    expect(parseCzechNumber(input).kind).toBe("invalid");
  });

  it("detects empty input", () => {
    expect(parseCzechNumber("   ").kind).toBe("empty");
  });
});
