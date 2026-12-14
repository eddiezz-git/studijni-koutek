import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  type Firestore,
} from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

// Synthetic identities only (CLAUDE.md, rule 1).
const FAM = "fam-test";
const OTHER = "fam-other";
const A = "student-a";
const B = "student-b";

let env: RulesTestEnvironment;

const parent = () => env.authenticatedContext("u-parent", { role: "parent", familyId: FAM }).firestore() as unknown as Firestore;
const studentA = () => env.authenticatedContext("u-a", { role: "student", familyId: FAM, studentId: A }).firestore() as unknown as Firestore;
const studentB = () => env.authenticatedContext("u-b", { role: "student", familyId: FAM, studentId: B }).firestore() as unknown as Firestore;
const strangerParent = () => env.authenticatedContext("u-x", { role: "parent", familyId: OTHER }).firestore() as unknown as Firestore;
const noClaims = () => env.authenticatedContext("u-nobody").firestore() as unknown as Firestore;
const anon = () => env.unauthenticatedContext().firestore() as unknown as Firestore;

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function attempt(id: string, studentId = A, overrides: Record<string, unknown> = {}) {
  const now = Date.now();
  return {
    id,
    studentId,
    topicId: "t-approved",
    contentVersion: 1,
    mode: "test",
    startedAt: Timestamp.fromMillis(now - 120_000),
    finishedAt: Timestamp.fromMillis(now - 1_000),
    answers: [
      { questionId: "q1", rev: 1, outcome: "correct" },
      { questionId: "q2", rev: 1, outcome: "incorrect" },
    ],
    score: { correct: 1, total: 2 },
    stars: 1,
    ...overrides,
  };
}

beforeAll(async () => {
  const rulesPath = fileURLToPath(new URL("../firestore.rules", import.meta.url));
  env = await initializeTestEnvironment({
    projectId: "demo-studijni-koutek",
    firestore: { rules: readFileSync(rulesPath, "utf8") },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const set = (path: string, data: Record<string, unknown>) => setDoc(doc(db, path), data);
    await set(`families/${FAM}`, { name: "Test" });
    await set(`families/${OTHER}`, { name: "Other" });
    await set(`families/${FAM}/members/u-a`, { role: "student", studentId: A });
    await set(`families/${FAM}/members/u-parent`, { role: "parent" });
    await set(`families/${FAM}/students/${A}`, { displayName: "A", grade: 4, avatar: "fox", theme: "blue" });
    await set(`families/${FAM}/students/${B}`, { displayName: "B", grade: 1 });
    await set(`families/${FAM}/topics/t-approved`, { status: "approved", studentIds: [A], title: "OK", updatedAt: 1 });
    await set(`families/${FAM}/topics/t-draft`, { status: "draft", studentIds: [A], title: "Draft", updatedAt: 2 });
    await set(`families/${FAM}/topics/t-for-b`, { status: "approved", studentIds: [B], title: "B only", updatedAt: 3 });
    await set(`families/${FAM}/students/${A}/attempts/${uuid(1)}`, attempt(uuid(1)));
    await set(`families/${FAM}/students/${B}/school/x1`, { kind: "exam", subject: "cj" });
    await set(`families/${FAM}/students/${A}/school/x2`, { kind: "exam", subject: "m" });
  });
});

describe("access without proper claims", () => {
  it("denies anonymous users everything", async () => {
    await assertFails(getDoc(doc(anon(), `families/${FAM}`)));
    await assertFails(getDoc(doc(anon(), `families/${FAM}/topics/t-approved`)));
  });
  it("denies signed-in users without claims", async () => {
    await assertFails(getDoc(doc(noClaims(), `families/${FAM}`)));
    await assertFails(setDoc(doc(noClaims(), `families/${FAM}/topics/new`), { status: "draft", studentIds: [] }));
  });
  it("denies a parent of another family", async () => {
    await assertFails(getDoc(doc(strangerParent(), `families/${FAM}`)));
    await assertFails(getDoc(doc(strangerParent(), `families/${FAM}/students/${A}`)));
  });
  it("denies creating families and members from the client", async () => {
    await assertFails(setDoc(doc(parent(), "families/new-fam"), { name: "x" }));
    await assertFails(setDoc(doc(parent(), `families/${FAM}/members/u-new`), { role: "parent" }));
  });
});

describe("parent", () => {
  it("reads everything in the family", async () => {
    await assertSucceeds(getDoc(doc(parent(), `families/${FAM}/students/${B}`)));
    await assertSucceeds(getDoc(doc(parent(), `families/${FAM}/topics/t-draft`)));
    await assertSucceeds(getDocs(collection(parent(), `families/${FAM}/students/${A}/attempts`)));
  });
  it("manages topics and school data", async () => {
    await assertSucceeds(setDoc(doc(parent(), `families/${FAM}/topics/t-new`), { status: "draft", studentIds: [A], title: "N" }));
    await assertSucceeds(updateDoc(doc(parent(), `families/${FAM}/topics/t-draft`), { status: "approved" }));
    await assertFails(setDoc(doc(parent(), `families/${FAM}/topics/t-bad`), { status: "published", studentIds: [] }));
    await assertSucceeds(setDoc(doc(parent(), `families/${FAM}/students/${A}/school/x3`), { kind: "grade" }));
  });
  it("cannot change or delete attempts", async () => {
    const ref = doc(parent(), `families/${FAM}/students/${A}/attempts/${uuid(1)}`);
    await assertFails(updateDoc(ref, { stars: 3 }));
    await assertFails(deleteDoc(ref));
  });
  it("cannot write attempts on behalf of a child", async () => {
    await assertFails(setDoc(doc(parent(), `families/${FAM}/students/${A}/attempts/${uuid(9)}`), attempt(uuid(9))));
  });
});

describe("student", () => {
  it("reads own profile but not a sibling's", async () => {
    await assertSucceeds(getDoc(doc(studentA(), `families/${FAM}/students/${A}`)));
    await assertFails(getDoc(doc(studentA(), `families/${FAM}/students/${B}`)));
  });
  it("reads only approved topics assigned to them", async () => {
    await assertSucceeds(getDoc(doc(studentA(), `families/${FAM}/topics/t-approved`)));
    await assertFails(getDoc(doc(studentA(), `families/${FAM}/topics/t-draft`)));
    await assertFails(getDoc(doc(studentA(), `families/${FAM}/topics/t-for-b`)));
  });
  it("can list topics only with the matching query constraints", async () => {
    const col = collection(studentA(), `families/${FAM}/topics`);
    await assertSucceeds(getDocs(query(col, where("status", "==", "approved"), where("studentIds", "array-contains", A))));
    await assertFails(getDocs(col));
    await assertFails(getDocs(query(col, where("studentIds", "array-contains", A))));
  });
  it("cannot write topics or school data", async () => {
    await assertFails(updateDoc(doc(studentA(), `families/${FAM}/topics/t-approved`), { title: "x" }));
    await assertFails(setDoc(doc(studentA(), `families/${FAM}/students/${A}/school/x9`), { kind: "grade", value: 1 }));
    await assertFails(updateDoc(doc(studentA(), `families/${FAM}/students/${A}/school/x2`), { value: 1 }));
  });
  it("reads own school data but not a sibling's", async () => {
    await assertSucceeds(getDoc(doc(studentA(), `families/${FAM}/students/${A}/school/x2`)));
    await assertFails(getDoc(doc(studentA(), `families/${FAM}/students/${B}/school/x1`)));
  });
  it("changes only avatar and theme of own profile", async () => {
    const ref = doc(studentA(), `families/${FAM}/students/${A}`);
    await assertSucceeds(updateDoc(ref, { avatar: "owl", theme: "green" }));
    await assertSucceeds(updateDoc(ref, { guide: "🦔" })); // animal guide (ADR-021)
    await assertFails(updateDoc(ref, { grade: 9 }));
    await assertFails(updateDoc(doc(studentA(), `families/${FAM}/students/${B}`), { avatar: "owl" }));
  });
  it("reads only own member record", async () => {
    await assertSucceeds(getDoc(doc(studentA(), `families/${FAM}/members/u-a`)));
    await assertFails(getDoc(doc(studentA(), `families/${FAM}/members/u-parent`)));
  });
});

describe("attempts", () => {
  const path = (s: string, id: string) => `families/${FAM}/students/${s}/attempts/${id}`;

  it("accepts a valid attempt by the child", async () => {
    await assertSucceeds(setDoc(doc(studentA(), path(A, uuid(2))), attempt(uuid(2))));
  });
  it("accepts a finished game (ADR-028) and rejects an unknown mode", async () => {
    await assertSucceeds(setDoc(doc(studentA(), path(A, uuid(20))), attempt(uuid(20), A, { mode: "game", game: { id: "pexeso-znalosti", profile: "badatel", level: 2, evidence: "practice" } })));
    await assertFails(setDoc(doc(studentA(), path(A, uuid(21))), attempt(uuid(21), A, { mode: "hra" })));
  });
  it("public list of profiles: anyone reads, only the parent writes, nothing else is public", async () => {
    const path = `families/${FAM}/public/profiles`;
    const profiles = [{ studentId: A, displayName: "Anna", grade: 4, avatar: "🦊" }];
    await assertSucceeds(setDoc(doc(parent(), path), { profiles }));
    await assertSucceeds(getDoc(doc(anon(), path)));
    await assertFails(setDoc(doc(anon(), path), { profiles: [] }));
    await assertFails(setDoc(doc(studentA(), path), { profiles: [] }));
    await assertFails(setDoc(doc(parent(), path), { profiles, secret: "x" }));
    await assertFails(getDoc(doc(anon(), `families/${FAM}/public/other`)));
    await assertFails(getDoc(doc(anon(), `families/${FAM}/students/${A}`)));
  });
  it("pictures: parent uploads, children of the family read, nobody else", async () => {
    const path = `families/${FAM}/images/les-patra`;
    await assertSucceeds(setDoc(doc(parent(), path), { data: "data:image/webp;base64,AAAA", w: 10, h: 10, title: "Les" }));
    await assertFails(setDoc(doc(studentA(), `families/${FAM}/images/x`), { data: "data:image/webp;base64,AAAA", w: 1, h: 1, title: "x" }));
    await assertFails(setDoc(doc(parent(), `families/${FAM}/images/y`), { data: "javascript:alert(1)", w: 1, h: 1, title: "y" }));
    await assertSucceeds(getDoc(doc(studentA(), path)));
  });
  it("game stats: the child keeps its badges, a sibling cannot write", async () => {
    const path = `families/${FAM}/students/${A}/games/stats`;
    const base = { games: {}, subjects: {}, mastered: {}, best: {} };
    await assertSucceeds(setDoc(doc(studentA(), path), { ...base, badges: { "maly-objevitel": "2026-12-13" } }));
    await assertFails(setDoc(doc(studentA(), path), { ...base, badges: {} }));
    await assertSucceeds(setDoc(doc(studentA(), path), { ...base, badges: { "maly-objevitel": "2026-12-13", "mistr-pismenek": "2026-12-14" } }));
    await assertFails(setDoc(doc(studentB(), path), { ...base, badges: { x: "1" } }));
    await assertFails(setDoc(doc(studentA(), `families/${FAM}/students/${A}/games/other`), { ...base, badges: {} }));
  });
  it("lets the parent save learning settings, not the child", async () => {
    await assertSucceeds(updateDoc(doc(parent(), `families/${FAM}/students/${A}`), { learning: { profile: "badatel", games: { "pexeso-obrazky": "on" } }, grade: 4 }));
    await assertFails(updateDoc(doc(studentA(), `families/${FAM}/students/${A}`), { learning: { games: { dvojice: "on" } } }));
  });
  it("rejects an attempt for a sibling", async () => {
    await assertFails(setDoc(doc(studentA(), path(B, uuid(3))), attempt(uuid(3), B)));
    await assertFails(setDoc(doc(studentB(), path(A, uuid(4))), attempt(uuid(4), A)));
  });
  it("rejects a non-UUID id or mismatching id field", async () => {
    await assertFails(setDoc(doc(studentA(), path(A, "attempt-1")), attempt("attempt-1")));
    await assertFails(setDoc(doc(studentA(), path(A, uuid(5))), attempt(uuid(6))));
  });
  it("rejects inconsistent scores and extra fields", async () => {
    await assertFails(setDoc(doc(studentA(), path(A, uuid(7))), attempt(uuid(7), A, { score: { correct: 3, total: 2 } })));
    await assertFails(setDoc(doc(studentA(), path(A, uuid(8))), attempt(uuid(8), A, { score: { correct: 1, total: 5 } })));
    await assertFails(setDoc(doc(studentA(), path(A, uuid(10))), attempt(uuid(10), A, { grade: 1 })));
  });
  it("rejects attempts finished in the future", async () => {
    const later = Timestamp.fromMillis(Date.now() + 3_600_000);
    await assertFails(setDoc(doc(studentA(), path(A, uuid(11))), attempt(uuid(11), A, { finishedAt: later })));
  });
  it("makes attempts immutable for the child", async () => {
    const ref = doc(studentA(), path(A, uuid(1)));
    await assertFails(updateDoc(ref, { stars: 3 }));
    await assertFails(deleteDoc(ref));
    await assertFails(setDoc(ref, attempt(uuid(1))));
  });
  it("hides a sibling's attempts", async () => {
    await assertFails(getDocs(collection(studentB(), `families/${FAM}/students/${A}/attempts`)));
  });
});

describe("grade visibility, daily stars, collection (ADR-017)", () => {
  const grade = { kind: "grade", edookitId: "9", date: "2026-12-02", subject: "matematika", subjectName: "Matematika", category: "written", title: "t", mark: "4", source: "edookit", importedAt: "2026-12-12T00:00:00Z" };
  it("hides grades from the child unless allowed or recommended", async () => {
    await assertSucceeds(setDoc(doc(parent(), `families/${FAM}/students/${A}/school/g-9`), grade));
    await assertSucceeds(setDoc(doc(parent(), `families/${FAM}/students/${A}/school/g-10`), { ...grade, edookitId: "10", recommended: true }));
    await assertFails(getDoc(doc(studentA(), `families/${FAM}/students/${A}/school/g-9`)));
    await assertSucceeds(getDoc(doc(studentA(), `families/${FAM}/students/${A}/school/g-10`)));
    await assertSucceeds(getDocs(query(collection(studentA(), `families/${FAM}/students/${A}/school`), where("kind", "==", "grade"), where("recommended", "==", true))));
    await assertFails(getDocs(query(collection(studentA(), `families/${FAM}/students/${A}/school`), where("kind", "==", "grade"))));
    await assertSucceeds(updateDoc(doc(parent(), `families/${FAM}/students/${A}`), { showGrades: true }));
    await assertSucceeds(getDocs(query(collection(studentA(), `families/${FAM}/students/${A}/school`), where("kind", "==", "grade"))));
    await assertFails(getDocs(query(collection(studentB(), `families/${FAM}/students/${A}/school`), where("kind", "==", "grade"))));
  });
  it("child cannot allow grades for itself", async () => {
    await assertFails(updateDoc(doc(studentA(), `families/${FAM}/students/${A}`), { showGrades: true }));
  });
  it("one daily star per day, never overwritten", async () => {
    const d = { date: "2026-12-12", topicId: "t", attemptId: "x", at: "now" };
    await assertSucceeds(setDoc(doc(studentA(), `families/${FAM}/students/${A}/daily/2026-12-12`), d));
    await assertFails(setDoc(doc(studentA(), `families/${FAM}/students/${A}/daily/2026-12-12`), { ...d, attemptId: "y" }));
    await assertFails(setDoc(doc(studentB(), `families/${FAM}/students/${A}/daily/2026-12-13`), { ...d, date: "2026-12-13" }));
    await assertFails(setDoc(doc(studentA(), `families/${FAM}/students/${A}/daily/2026-12-14`), { ...d, date: "2026-12-14", stars: 5 }));
  });
  it("collection slot is created once", async () => {
    await assertSucceeds(setDoc(doc(studentA(), `families/${FAM}/students/${A}/collection/1`), { slot: 1, animal: "🦊", at: "now" }));
    await assertFails(setDoc(doc(studentA(), `families/${FAM}/students/${A}/collection/1`), { slot: 1, animal: "🦉", at: "now" }));
    await assertFails(setDoc(doc(studentA(), `families/${FAM}/students/${A}/collection/2`), { slot: 3, animal: "🦉", at: "now" }));
  });
});

describe("switch keys (ADR-025)", () => {
  it("only the parent reads and writes the children's keys", async () => {
    await assertSucceeds(setDoc(doc(parent(), `families/${FAM}/secrets/childKeys`), { keys: { [A]: "anna482" } }));
    await assertSucceeds(getDoc(doc(parent(), `families/${FAM}/secrets/childKeys`)));
    await assertFails(getDoc(doc(studentA(), `families/${FAM}/secrets/childKeys`)));
    await assertFails(setDoc(doc(studentA(), `families/${FAM}/secrets/childKeys`), { keys: {} }));
  });
});

describe("habits (ADR-024)", () => {
  const habit = { studentId: A, title: "Klavír", icon: "🎹", minMinutes: 5, maxMinutes: 10, schedules: [], startDate: "2026-12-12", status: "active", gamification: true, exceptions: {} };
  it("parent defines, own child reads, sibling and child cannot change", async () => {
    await assertSucceeds(setDoc(doc(parent(), `families/${FAM}/habits/klavir-a`), habit));
    await assertSucceeds(getDoc(doc(studentA(), `families/${FAM}/habits/klavir-a`)));
    await assertFails(getDoc(doc(studentB(), `families/${FAM}/habits/klavir-a`)));
    await assertFails(setDoc(doc(studentA(), `families/${FAM}/habits/klavir-a`), { ...habit, minMinutes: 1 }));
    await assertSucceeds(getDocs(query(collection(studentA(), `families/${FAM}/habits`), where("studentId", "==", A))));
  });
  it("one log per day with a matching id; child can correct it; sibling cannot", async () => {
    const lg = { habitId: "klavir-a", date: "2026-12-12", home: "done", by: "child", updatedAt: "x" };
    await assertSucceeds(setDoc(doc(studentA(), `families/${FAM}/students/${A}/habitLogs/klavir-a_2026-12-12`), lg));
    await assertSucceeds(setDoc(doc(studentA(), `families/${FAM}/students/${A}/habitLogs/klavir-a_2026-12-12`), { ...lg, home: "not" }));
    await assertFails(setDoc(doc(studentA(), `families/${FAM}/students/${A}/habitLogs/klavir-a_2026-12-13`), lg));
    await assertFails(setDoc(doc(studentA(), `families/${FAM}/students/${A}/habitLogs/klavir-a_2026-12-12`), { ...lg, home: "maybe" }));
    await assertFails(setDoc(doc(studentB(), `families/${FAM}/students/${A}/habitLogs/klavir-a_2026-12-12`), lg));
    await assertSucceeds(setDoc(doc(parent(), `families/${FAM}/students/${A}/habitLogs/klavir-a_2026-12-12`), { ...lg, by: "parent" }));
  });
  it("milestones are never removed", async () => {
    await assertSucceeds(setDoc(doc(studentA(), `families/${FAM}/students/${A}/habitProgress/klavir-a`), { unlocked: { a: "1", b: "2" } }));
    await assertFails(setDoc(doc(studentA(), `families/${FAM}/students/${A}/habitProgress/klavir-a`), { unlocked: { a: "1" } }));
    await assertSucceeds(setDoc(doc(studentA(), `families/${FAM}/students/${A}/habitProgress/klavir-a`), { unlocked: { a: "1", b: "2", c: "3" } }));
  });
});

describe("math state (ADR-023)", () => {
  const st = { facts: { m7x8: { a: 1, c: 1, w: 0, h: 0, r: "c", d: ["2026-12-12"], wa: [], last: "2026-12-12", lvl: 1, peak: 1 } }, sessions: [], records: {}, badges: {}, fixes: 0 };
  it("child writes own state, sibling not, parent reads, other doc ids refused", async () => {
    await assertSucceeds(setDoc(doc(studentA(), `families/${FAM}/students/${A}/math/state`), st));
    await assertFails(setDoc(doc(studentB(), `families/${FAM}/students/${A}/math/state`), st));
    await assertSucceeds(getDoc(doc(parent(), `families/${FAM}/students/${A}/math/state`)));
    await assertFails(setDoc(doc(studentA(), `families/${FAM}/students/${A}/math/other`), st));
    await assertFails(setDoc(doc(studentA(), `families/${FAM}/students/${A}/math/state`), { ...st, extra: 1 }));
  });
});

describe("skills (ADR-019)", () => {
  const sk = { skillId: "mat-mala-nasobilka", title: "Malá násobilka", subject: "matematika", topicIds: ["t1"], events: [], totals: { answers: 0, correct: 0, independent: 0, hints: 0 }, level: 2, peak: 3, updatedAt: "x", attemptIds: ["a1"] };
  it("child writes own skill, sibling cannot, parent reads", async () => {
    await assertSucceeds(setDoc(doc(studentA(), `families/${FAM}/students/${A}/skills/mat-mala-nasobilka`), sk));
    await assertFails(setDoc(doc(studentB(), `families/${FAM}/students/${A}/skills/mat-mala-nasobilka`), sk));
    await assertSucceeds(getDoc(doc(parent(), `families/${FAM}/students/${A}/skills/mat-mala-nasobilka`)));
    await assertSucceeds(setDoc(doc(parent(), `families/${FAM}/students/${A}/skills/mat-mala-nasobilka`), { ...sk, peak: 3 })); // retro-computation (ADR-026)
  });
  it("peak never goes down and level stays in range", async () => {
    await assertSucceeds(setDoc(doc(studentA(), `families/${FAM}/students/${A}/skills/mat-mala-nasobilka`), sk));
    await assertFails(setDoc(doc(studentA(), `families/${FAM}/students/${A}/skills/mat-mala-nasobilka`), { ...sk, peak: 2, level: 1 }));
    await assertFails(setDoc(doc(studentA(), `families/${FAM}/students/${A}/skills/mat-jine`), { ...sk, skillId: "mat-jine", level: 5, peak: 5 }));
    await assertFails(setDoc(doc(studentA(), `families/${FAM}/students/${A}/skills/mat-mala-nasobilka`), { ...sk, extra: 1 }));
  });
});

describe("school grades (rsp.school import)", () => {
  const grade = { kind: "grade", edookitId: "1", date: "2026-12-02", subject: "matematika", subjectName: "Matematika", category: "written", title: "t", mark: "2", source: "edookit", importedAt: "2026-12-12T00:00:00Z" };
  it("parent imports grades, child reads own list, sibling does not", async () => {
    await assertSucceeds(setDoc(doc(parent(), `families/${FAM}/students/${A}/school/g-1`), { ...grade, recommended: true }));
    await assertSucceeds(getDocs(query(collection(studentA(), `families/${FAM}/students/${A}/school`), where("kind", "==", "grade"), where("recommended", "==", true))));
    await assertFails(getDocs(query(collection(studentB(), `families/${FAM}/students/${A}/school`), where("kind", "==", "grade"), where("recommended", "==", true))));
  });
  it("child cannot write or change grades", async () => {
    await assertFails(setDoc(doc(studentA(), `families/${FAM}/students/${A}/school/g-2`), grade));
    await assertFails(setDoc(doc(studentA(), `families/${FAM}/students/${A}/school/g-1`), { ...grade, mark: "1" }));
  });
});

describe("progress and reviews", () => {
  it("lets the child write own progress only", async () => {
    await assertSucceeds(setDoc(doc(studentA(), `families/${FAM}/students/${A}/progress/t-approved`), { studentId: A, q: {} }));
    await assertFails(setDoc(doc(studentA(), `families/${FAM}/students/${B}/progress/t-for-b`), { studentId: B }));
    await assertFails(setDoc(doc(studentA(), `families/${FAM}/students/${A}/progress/t-x`), { studentId: B }));
  });
  it("lets only the parent create reviews, nobody change them", async () => {
    const path = `families/${FAM}/students/${A}/reviews/r1`;
    await assertFails(setDoc(doc(studentA(), path), { outcome: "correct" }));
    await assertSucceeds(setDoc(doc(parent(), path), { outcome: "correct" }));
    await assertFails(updateDoc(doc(parent(), path), { outcome: "incorrect" }));
  });
});
