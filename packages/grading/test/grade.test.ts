import { describe, expect, it } from "vitest";
import type { Question } from "@sk/schema";
import {
  gradeNumeric,
  gradeQuantity,
  gradeQuestion,
  gradeTextKnowledge,
  gradeTextSpelling,
} from "../src/index.js";

const num = (value: string, extra: Partial<{ tolerance: string; allowFraction: boolean; requiredFormat: "any" | "integer" | "decimal" | "fraction" }> = {}) => ({
  value,
  tolerance: "0",
  allowFraction: true,
  requiredFormat: "any" as const,
  ...extra,
});

describe("gradeNumeric – mandatory cases", () => {
  it("1,5 is not 15", () => {
    expect(gradeNumeric(num("15"), "1,5").outcome).toBe("incorrect");
    expect(gradeNumeric(num("1,5"), "15").outcome).toBe("incorrect");
  });
  it("-3 is not 3", () => {
    expect(gradeNumeric(num("3"), "-3").outcome).toBe("incorrect");
    expect(gradeNumeric(num("-3"), "3").outcome).toBe("incorrect");
  });
  it("1/2 is not 12", () => {
    expect(gradeNumeric(num("12"), "1/2").outcome).toBe("incorrect");
    expect(gradeNumeric(num("1/2"), "12").outcome).toBe("incorrect");
  });
  it("0,5 equals 1/2 when no format is required", () => {
    expect(gradeNumeric(num("1/2"), "0,5").outcome).toBe("correct");
    expect(gradeNumeric(num("0,5"), "1/2").outcome).toBe("correct");
  });
  it("1,5 equals 1.5", () => {
    expect(gradeNumeric(num("1,5"), "1.5").outcome).toBe("correct");
  });
});

describe("gradeNumeric – formats and tolerance", () => {
  it("rejects a fraction when fractions are not allowed, with reason format", () => {
    expect(gradeNumeric(num("0,5", { allowFraction: false }), "1/2")).toMatchObject({ outcome: "incorrect", reason: "format" });
  });
  it("requires a fraction when asked", () => {
    expect(gradeNumeric(num("1/2", { requiredFormat: "fraction" }), "0,5")).toMatchObject({ outcome: "incorrect", reason: "format" });
    expect(gradeNumeric(num("1/2", { requiredFormat: "fraction" }), "2/4").outcome).toBe("correct");
  });
  it("requires an integer when asked", () => {
    expect(gradeNumeric(num("4", { requiredFormat: "integer" }), "4,0")).toMatchObject({ outcome: "incorrect", reason: "format" });
    expect(gradeNumeric(num("4", { requiredFormat: "integer" }), "4").outcome).toBe("correct");
  });
  it("applies tolerance", () => {
    expect(gradeNumeric(num("3,14", { tolerance: "0,01" }), "3,15").outcome).toBe("correct");
    expect(gradeNumeric(num("3,14", { tolerance: "0,01" }), "3,16").outcome).toBe("incorrect");
  });
  it("sends ambiguous input to review instead of marking it wrong", () => {
    expect(gradeNumeric(num("1500"), "1.500")).toMatchObject({ outcome: "review", reason: "ambiguous-number" });
  });
  it("accepts thousands with spaces", () => {
    expect(gradeNumeric(num("1330"), "1 330").outcome).toBe("correct");
  });
  it("handles empty and non-numeric input", () => {
    expect(gradeNumeric(num("5"), "")).toMatchObject({ outcome: "incorrect", reason: "empty" });
    expect(gradeNumeric(num("5"), "pět")).toMatchObject({ outcome: "incorrect", reason: "not-a-number" });
  });
});

describe("gradeQuantity", () => {
  const spec = (value: string, unit: string, allowedUnits: string[] = [], tolerance = "0") => ({ value, unit, allowedUnits, tolerance });
  it("converts units", () => {
    expect(gradeQuantity(spec("1,5", "m"), "150 cm").outcome).toBe("correct");
    expect(gradeQuantity(spec("2", "kg"), "2000g").outcome).toBe("correct");
    expect(gradeQuantity(spec("25", "kPa"), "0,025 MPa").outcome).toBe("correct");
    expect(gradeQuantity(spec("1", "l"), "10 dl").outcome).toBe("correct");
    expect(gradeQuantity(spec("1", "h"), "60 min").outcome).toBe("correct");
    expect(gradeQuantity(spec("50", "dkg"), "0,5 kg").outcome).toBe("correct");
  });
  it("requires a unit", () => {
    expect(gradeQuantity(spec("150", "cm"), "150")).toMatchObject({ outcome: "incorrect", reason: "missing-unit" });
  });
  it("rejects a unit of another dimension", () => {
    expect(gradeQuantity(spec("150", "cm"), "150 kg")).toMatchObject({ outcome: "incorrect", reason: "unit" });
  });
  it("respects allowed units", () => {
    expect(gradeQuantity(spec("150", "cm", ["cm"]), "1,5 m")).toMatchObject({ outcome: "incorrect", reason: "unit-not-allowed" });
  });
  it("sends unknown units to review", () => {
    expect(gradeQuantity(spec("150", "cm"), "150 palců")).toMatchObject({ outcome: "review", reason: "unknown-unit" });
  });
  it("keeps value errors", () => {
    expect(gradeQuantity(spec("1,5", "m"), "15 cm")).toMatchObject({ outcome: "incorrect", reason: "value" });
  });
});

describe("gradeTextKnowledge", () => {
  const spec = (accepted: string[], ignoreCase = true, ignoreDiacritics = false) => ({ accepted, ignoreCase, ignoreDiacritics });
  it("accepts alternatives, case and final period", () => {
    expect(gradeTextKnowledge(spec(["Praha", "hlavní město Praha"]), "praha.").outcome).toBe("correct");
    expect(gradeTextKnowledge(spec(["Praha", "hlavní město Praha"]), "Hlavní  město Praha").outcome).toBe("correct");
  });
  it("ignores diacritics only when allowed", () => {
    expect(gradeTextKnowledge(spec(["čitatel"], true, true), "citatel").outcome).toBe("correct");
    expect(gradeTextKnowledge(spec(["čitatel"]), "citatel")).toMatchObject({ outcome: "incorrect", reason: "diacritics" });
  });
  it("checks case only when required", () => {
    expect(gradeTextKnowledge(spec(["Vltava"], false), "vltava")).toMatchObject({ outcome: "incorrect", reason: "case" });
  });
  it("sends near misses to review", () => {
    expect(gradeTextKnowledge(spec(["jmenovatel"]), "jmenovatl")).toMatchObject({ outcome: "review", reason: "close" });
  });
  it("marks clearly different answers wrong", () => {
    expect(gradeTextKnowledge(spec(["jmenovatel"]), "čitatel")).toMatchObject({ outcome: "incorrect", reason: "mismatch" });
  });
});

describe("gradeTextSpelling", () => {
  const spec = (accepted: string[], checkPunctuation = true) => ({ accepted, checkPunctuation });
  it("requires exact spelling", () => {
    expect(gradeTextSpelling(spec(["Byli jsme v lese."]), "Byli jsme v lese.").outcome).toBe("correct");
    expect(gradeTextSpelling(spec(["Byli jsme v lese."]), "Bily jsme v lese.").outcome).toBe("incorrect");
  });
  it("names the kind of mistake", () => {
    expect(gradeTextSpelling(spec(["žába"]), "zaba")).toMatchObject({ reason: "diacritics" });
    expect(gradeTextSpelling(spec(["Praha"]), "praha")).toMatchObject({ reason: "case" });
    expect(gradeTextSpelling(spec(["Ano, přišel."]), "Ano přišel.")).toMatchObject({ reason: "punctuation" });
  });
  it("ignores punctuation when not checked", () => {
    expect(gradeTextSpelling(spec(["Ano, přišel."], false), "Ano přišel").outcome).toBe("correct");
  });
  it("ignores typographic quote variants", () => {
    expect(gradeTextSpelling(spec(["„Ahoj“"]), '"Ahoj"').outcome).toBe("correct");
  });
});

describe("gradeQuestion", () => {
  const single: Question = {
    id: "q1", rev: 1, type: "single-choice", prompt: "?",
    options: [{ id: "a", text: "A" }, { id: "b", text: "B" }],
    answer: { correct: ["b"] },
  };
  const multi: Question = {
    id: "q2", rev: 1, type: "multi-choice", prompt: "?",
    options: [{ id: "a", text: "A" }, { id: "b", text: "B" }, { id: "c", text: "C" }],
    answer: { correct: ["a", "c"] },
  };
  it("grades choices by option id", () => {
    expect(gradeQuestion(single, { kind: "choice", selected: ["b"] }).outcome).toBe("correct");
    expect(gradeQuestion(single, { kind: "choice", selected: ["a"] }).outcome).toBe("incorrect");
    expect(gradeQuestion(multi, { kind: "choice", selected: ["c", "a"] }).outcome).toBe("correct");
    expect(gradeQuestion(multi, { kind: "choice", selected: ["a"] }).outcome).toBe("incorrect");
  });
  it("grades true/false", () => {
    const tf: Question = { id: "q3", rev: 1, type: "true-false", prompt: "?", answer: { correct: false } };
    expect(gradeQuestion(tf, { kind: "boolean", value: false }).outcome).toBe("correct");
  });
  it("always sends open questions to review", () => {
    const open: Question = { id: "q4", rev: 1, type: "open", prompt: "?", answer: {} };
    expect(gradeQuestion(open, { kind: "text", value: "cokoli" }).outcome).toBe("review");
  });
  it("rejects a response of the wrong kind", () => {
    expect(gradeQuestion(single, { kind: "text", value: "b" }).outcome).toBe("incorrect");
  });
});
