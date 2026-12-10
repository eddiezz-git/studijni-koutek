import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { migratePackage, validatePackage, validatePackageText } from "../src/index.js";

const samplePath = fileURLToPath(new URL("../../../fixtures/package-sample.json", import.meta.url));
const sampleText = readFileSync(samplePath, "utf8");
const sample = () => JSON.parse(sampleText);

describe("validatePackage", () => {
  it("accepts the synthetic sample and applies defaults", () => {
    const r = validatePackage(sample());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const q3 = r.data.topics[0]!.questions[2]!;
    expect(q3.rev).toBe(1);
    expect(q3.type).toBe("numeric");
    if (q3.type === "numeric") {
      expect(q3.answer.tolerance).toBe("0");
      expect(q3.answer.allowFraction).toBe(true);
      expect(q3.answer.requiredFormat).toBe("any");
    }
    expect(r.migratedFrom).toBe(1);
  });

  it("rejects invalid JSON text", () => {
    const r = validatePackageText("{ nope");
    expect(r.ok).toBe(false);
  });

  it("rejects unknown schema and future versions", () => {
    expect(validatePackage({ schema: "other", schemaVersion: 1 }).ok).toBe(false);
    const future = { ...sample(), schemaVersion: 99 };
    const r = validatePackage(future);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0]!.message).toMatch(/verzi 99/);
  });

  it("rejects a correct answer that is not among the options", () => {
    const pkg = sample();
    pkg.topics[0].questions[0].answer.correct = ["x"];
    const r = validatePackage(pkg);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0]!.path).toBe("topics[0].questions[0].answer.correct[0]");
  });

  it("rejects duplicate question ids and duplicate topic keys", () => {
    const pkg = sample();
    pkg.topics[0].questions[1].id = "q1";
    expect(validatePackage(pkg).ok).toBe(false);

    const pkg2 = sample();
    pkg2.topics.push(structuredClone(pkg2.topics[0]));
    const r2 = validatePackage(pkg2);
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(r2.errors.some((e) => e.path === "topics[1].externalKey")).toBe(true);
  });

  it("rejects real names instead of pseudonyms", () => {
    const pkg = sample();
    pkg.topics[0].student = "Jana";
    expect(validatePackage(pkg).ok).toBe(false);
  });

  it("rejects an unknown question type", () => {
    const pkg = sample();
    pkg.topics[0].questions[0].type = "essay";
    expect(validatePackage(pkg).ok).toBe(false);
  });

  it("warns about missing explanations and extensions", () => {
    const pkg = sample();
    delete pkg.topics[0].questions[0].explanation;
    pkg.topics[0].notes[0].extension = true;
    const r = validatePackage(pkg);
    expect(r.ok).toBe(true);
    expect(r.warnings.map((w) => w.path)).toEqual(
      expect.arrayContaining(["topics[0].questions[0].explanation", "topics[0].notes[0]"]),
    );
  });
});

describe("migratePackage", () => {
  it("passes the current version through unchanged", () => {
    const r = migratePackage(sample());
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.fromVersion).toBe(1);
  });

  it("rejects non-objects", () => {
    expect(migratePackage([]).ok).toBe(false);
    expect(migratePackage(null).ok).toBe(false);
  });
});
