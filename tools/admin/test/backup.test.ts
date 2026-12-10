import { Timestamp } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";
import { BACKUP_SCHEMA, decode, encode, parseBackup } from "../src/backup.js";
import { studentEmail } from "../src/firebase.js";

describe("backup encoding", () => {
  it("round-trips timestamps and nested data", () => {
    const ts = Timestamp.fromDate(new Date("2026-12-10T10:00:00Z"));
    const data = { a: 1, when: ts, list: [ts, { x: "y" }], nested: { ok: true } };
    const json = JSON.parse(JSON.stringify(encode(data)));
    expect(json.when).toEqual({ __ts: "2026-12-10T10:00:00.000Z" });
    const back = decode(json) as typeof data;
    expect((back.when as Timestamp).toMillis()).toBe(ts.toMillis());
    expect(back.list[1]).toEqual({ x: "y" });
    expect(back.nested.ok).toBe(true);
  });
});

describe("parseBackup", () => {
  const base = { schema: BACKUP_SCHEMA, schemaVersion: 1, exportedAt: "2026-12-10T10:00:00Z", familyId: "fam-a" };
  it("accepts documents of the family", () => {
    expect(parseBackup({ ...base, documents: [{ path: "families/fam-a/students/s1", data: {} }] }).documents).toHaveLength(1);
  });
  it("rejects documents outside the family", () => {
    expect(() => parseBackup({ ...base, documents: [{ path: "families/fam-b/students/s1", data: {} }] })).toThrow();
  });
  it("rejects other formats", () => {
    expect(() => parseBackup({ schema: "x" })).toThrow();
    expect(() => parseBackup({ ...base, schemaVersion: 2, documents: [] })).toThrow();
  });
});

describe("studentEmail", () => {
  it("builds a non-deliverable technical address", () => {
    expect(studentEmail("fam-a", "student-a")).toBe("student-a--fam-a@deti.studijni-koutek.invalid");
  });
});
