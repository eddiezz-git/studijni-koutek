import { describe, expect, it } from "vitest";
import { gradeAverage, markValue, validateSchoolPackageText } from "../src/school.js";

describe("markValue", () => {
  it.each([["1", 1], ["2-", 2.5], ["3+", 3], ["5", 5], [" 2 ", 2]] as const)("%s → %s", (m, v) => {
    expect(markValue(m)).toBe(v);
  });
  it.each(["nehodnocena", "nez.", "N", "Bezchybná práce", "6", ""])("%s → null", (m) => {
    expect(markValue(m)).toBeNull();
  });
});

describe("gradeAverage", () => {
  it("weights marks and skips summaries and non-numeric marks", () => {
    const r = gradeAverage([
      { mark: "1", weight: 1, category: "regular" },
      { mark: "3", weight: 2, category: "written" },
      { mark: "1", weight: 5, category: "summary" },
      { mark: "nehodnocena", category: "regular" },
    ]);
    expect(r.count).toBe(2);
    expect(r.average).toBeCloseTo(7 / 3);
  });
  it("returns null without numeric marks", () => {
    expect(gradeAverage([]).average).toBeNull();
  });
});

const sample = {
  schema: "rsp.school",
  schemaVersion: 1,
  schoolYear: "2026/27",
  students: [
    {
      student: "student-a",
      grade: 4,
      grades: [
        { edookitId: "1136860", date: "2026-12-02", subject: "matematika", subjectName: "Matematika", category: "written", title: "kruh a kružnice", mark: "2", weight: 1 },
      ],
    },
  ],
};

describe("validateSchoolPackageText", () => {
  it("accepts a valid file, also inside a ```json block", () => {
    expect(validateSchoolPackageText(JSON.stringify(sample)).ok).toBe(true);
    expect(validateSchoolPackageText("Tady:\n```json\n" + JSON.stringify(sample) + "\n```").ok).toBe(true);
  });
  it("rejects real names instead of pseudonyms and duplicates", () => {
    const named = { ...sample, students: [{ ...sample.students[0], student: "Marie" }] };
    expect(validateSchoolPackageText(JSON.stringify(named)).ok).toBe(false);
    const g = sample.students[0]!.grades[0]!;
    const dup = { ...sample, students: [{ ...sample.students[0], grades: [g, g] }] };
    expect(validateSchoolPackageText(JSON.stringify(dup)).ok).toBe(false);
  });
});
