// Synthetic demo data for local development. Refuses to run against a real project.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { FieldValue } from "firebase-admin/firestore";
import { packageTopicToDoc, studentEmail, validatePackage } from "@sk/schema";
import { init, usingEmulator } from "./firebase.js";

if (!usingEmulator()) {
  console.error("seed:dev běží jen proti emulátoru (FIRESTORE_EMULATOR_HOST a FIREBASE_AUTH_EMULATOR_HOST).");
  process.exit(1);
}
process.env.FIREBASE_PROJECT_ID ??= "demo-studijni-koutek";

const FAMILY = "demo";
const { db, auth } = init();

async function user(email: string, password: string, claims: Record<string, string>, displayName?: string) {
  const existing = await auth.getUserByEmail(email).catch(() => null);
  const u = existing ?? (await auth.createUser({ email, password, ...(displayName ? { displayName } : {}) }));
  await auth.setCustomUserClaims(u.uid, claims);
  return u.uid;
}

const parentUid = await user("rodic@example.com", "demo-heslo-1234", { role: "parent", familyId: FAMILY });
const aUid = await user(studentEmail(FAMILY, "student-a"), "anna482", { role: "student", familyId: FAMILY, studentId: "student-a" }, "Anna");
const bUid = await user(studentEmail(FAMILY, "student-b"), "bara739", { role: "student", familyId: FAMILY, studentId: "student-b" }, "Bára");

await db.doc(`families/${FAMILY}`).set({ name: "Demo rodina", subjects: [], createdAt: FieldValue.serverTimestamp() });
await db.doc(`families/${FAMILY}/members/${parentUid}`).set({ role: "parent", email: "rodic@example.com" });
await db.doc(`families/${FAMILY}/members/${aUid}`).set({ role: "student", studentId: "student-a" });
await db.doc(`families/${FAMILY}/members/${bUid}`).set({ role: "student", studentId: "student-b" });
await db.doc(`families/${FAMILY}/students/student-a`).set({ displayName: "Anna", grade: 4, rewardMode: "percent", quiz: { min: 10, max: 15 }, avatar: "🦊" });
await db.doc(`families/${FAMILY}/students/student-b`).set({ displayName: "Bára", grade: 1, rewardMode: "per-correct", quiz: { min: 5, max: 8 }, avatar: "🐢" });

const raw = JSON.parse(readFileSync(resolve(import.meta.dirname, "../../../fixtures/package-sample.json"), "utf8"));
const pkg = validatePackage(raw);
if (!pkg.ok) throw new Error("Neplatný fixture balíček");
const now = new Date().toISOString();
for (const topic of pkg.data.topics) {
  const doc = packageTopicToDoc(topic, pkg.data, ["student-a"], now);
  await db.doc(`families/${FAMILY}/topics/${topic.externalKey}`).set({ ...doc, status: "approved", updatedAt: FieldValue.serverTimestamp() });
}

const young = validatePackage({
  schema: "rsp.package",
  schemaVersion: 1,
  topics: [
    {
      externalKey: "prvouka-zvirata-na-statku",
      grade: 1,
      subject: "prvouka",
      title: "Zvířata na statku",
      flashcards: [
        { id: "f1", front: "Kdo dělá bú?", back: "kráva" },
        { id: "f2", front: "Kdo snáší vajíčka?", back: "slepice" },
      ],
      questions: [
        { id: "q1", type: "true-false", prompt: "Kráva dává mléko.", answer: { correct: true }, explanation: "Ano, z kravského mléka je třeba sýr." },
        { id: "q2", type: "single-choice", prompt: "Kdo snáší vajíčka?", options: [{ id: "a", text: "slepice" }, { id: "b", text: "koza" }, { id: "c", text: "kůň" }], answer: { correct: ["a"] }, explanation: "Vajíčka snáší slepice." },
        { id: "q3", type: "numeric", prompt: "Kolik nohou má kůň?", answer: { value: "4" }, explanation: "Kůň má čtyři nohy." },
        { id: "q4", type: "true-false", prompt: "Ovce má peří.", answer: { correct: false }, explanation: "Ovce má vlnu." },
        { id: "q5", type: "single-choice", prompt: "Kdo dělá mňau?", options: [{ id: "a", text: "pes" }, { id: "b", text: "kočka" }], answer: { correct: ["b"] }, explanation: "Mňau dělá kočka." },
      ],
    },
  ],
});
if (!young.ok) throw new Error(JSON.stringify(young.errors));
const t = young.data.topics[0]!;
await db.doc(`families/${FAMILY}/topics/${t.externalKey}`).set({ ...packageTopicToDoc(t, young.data, ["student-b"], now), status: "approved", updatedAt: FieldValue.serverTimestamp() });
await db.doc(`families/${FAMILY}/topics/koncept-ke-schvaleni`).set({ ...packageTopicToDoc(t, young.data, ["student-b"], now), title: "Koncept (nemá být vidět)", updatedAt: FieldValue.serverTimestamp() });

console.log(`Demo data: rodina "${FAMILY}", rodič rodic@example.com / demo-heslo-1234, Anna heslo anna482, Bára heslo bara739.`);
process.exit(0);
