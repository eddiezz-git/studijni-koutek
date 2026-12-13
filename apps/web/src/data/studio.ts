// Parent-only data access (rodičovské studio). Security Rules enforce the role.
import type { AttemptDoc, LearningSettings, PackageTopic, ProgressDoc, Question, StudentFocus, StudyPackage, TopicDoc, TopicStatus } from "@sk/schema";
import { ACTIVITY_KEYS, bumpRevisions, packageTopicToDoc, pickActivities } from "@sk/schema";
import { deleteField,
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "../firebase";
import type { Topic } from "./repo";

const fam = (f: string) => `families/${f}`;

export function watchAllTopics(familyId: string, onData: (t: Topic[]) => void, onError: (e: Error) => void): Unsubscribe {
  return onSnapshot(
    collection(db, `${fam(familyId)}/topics`),
    (snap) => {
      const topics = snap.docs.map((d) => ({ id: d.id, ...(d.data() as TopicDoc) }));
      topics.sort((a, b) => (a.status === b.status ? a.title.localeCompare(b.title, "cs") : a.status === "draft" ? -1 : b.status === "draft" ? 1 : a.status.localeCompare(b.status)));
      onData(topics);
    },
    onError,
  );
}

export async function getTopicDoc(familyId: string, topicId: string): Promise<Topic | null> {
  const snap = await getDoc(doc(db, `${fam(familyId)}/topics/${topicId}`));
  return snap.exists() ? { id: snap.id, ...(snap.data() as TopicDoc) } : null;
}

// ── import ────────────────────────────────────────────────────────────────

export type ImportAction = "create" | "new-version" | "skip";

export interface ImportItem {
  topic: PackageTopic;
  studentIds: string[];
  existing: Topic | null;
  action: ImportAction;
}

export async function prepareImport(familyId: string, topics: PackageTopic[], studentFor: (t: PackageTopic) => string[]): Promise<ImportItem[]> {
  return Promise.all(
    topics.map(async (topic) => {
      const existing = await getTopicDoc(familyId, topic.externalKey);
      return { topic, studentIds: studentFor(topic), existing, action: existing ? "new-version" : "create" } as ImportItem;
    }),
  );
}

/** Imported topics are always drafts; the parent approves them separately. */
export async function runImport(familyId: string, pkg: Pick<StudyPackage, "generator">, items: ImportItem[]): Promise<number> {
  let written = 0;
  const now = new Date().toISOString();
  for (const item of items) {
    if (item.action === "skip") continue;
    const base = packageTopicToDoc(item.topic, pkg, item.studentIds, now);
    const ref = doc(db, `${fam(familyId)}/topics/${item.topic.externalKey}`);
    if (item.action === "new-version" && item.existing) {
      await setDoc(ref, {
        ...base,
        questions: bumpRevisions(item.existing.questions, base.questions),
        // An exam date set in the app stays when the package has none (ADR-026).
        ...(!base.examRef && item.existing.examRef ? { examRef: item.existing.examRef } : {}),
        contentVersion: (item.existing.contentVersion ?? 1) + 1,
        status: "draft",
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, { ...base, updatedAt: serverTimestamp() });
    }
    written++;
  }
  return written;
}

// ── topic actions ─────────────────────────────────────────────────────────

export function setTopicStatus(familyId: string, topicId: string, status: TopicStatus): Promise<void> {
  return updateDoc(doc(db, `${fam(familyId)}/topics/${topicId}`), {
    status,
    updatedAt: serverTimestamp(),
    ...(status === "approved" ? { approvedAt: serverTimestamp() } : {}),
  });
}

export function updateTopicMeta(familyId: string, topicId: string, patch: Partial<Pick<TopicDoc, "title" | "studentIds" | "examRef">>): Promise<void> {
  return updateDoc(doc(db, `${fam(familyId)}/topics/${topicId}`), { ...patch, updatedAt: serverTimestamp() });
}

/** Replace content after a JSON edit: bumps contentVersion and changed question revisions. */
export async function replaceTopicContent(familyId: string, current: Topic, next: PackageTopic): Promise<void> {
  await updateDoc(doc(db, `${fam(familyId)}/topics/${current.id}`), {
    title: next.title,
    subject: next.subject,
    grade: next.grade,
    lang: next.lang,
    difficulty: next.difficulty,
    description: next.description ?? "",
    skills: next.skills,
    notes: next.notes,
    flashcards: next.flashcards,
    questions: bumpRevisions(current.questions, next.questions),
    // Game data (ADR-028): every key is written, an emptied list is cleared.
    ...Object.fromEntries(ACTIVITY_KEYS.map((k) => [k, next[k] ?? []])),
    sources: next.sources,
    ...(next.examRef ? { examRef: next.examRef } : {}),
    contentVersion: (current.contentVersion ?? 1) + 1,
    origin: { ...current.origin, kind: "manual" },
    updatedAt: serverTimestamp(),
  });
}

export function deleteTopic(familyId: string, topicId: string): Promise<void> {
  return deleteDoc(doc(db, `${fam(familyId)}/topics/${topicId}`));
}

/** Topic as an exchange-format topic (for editing and for re-use in Claude). */
export function topicToPackageTopic(t: Topic): PackageTopic {
  return {
    externalKey: t.externalKey,
    grade: t.grade,
    subject: t.subject,
    title: t.title,
    ...(t.description ? { description: t.description } : {}),
    lang: t.lang as PackageTopic["lang"],
    difficulty: t.difficulty,
    ...(t.examRef ? { examRef: t.examRef } : {}),
    sources: t.sources ?? [],
    skills: t.skills ?? [],
    notes: t.notes,
    flashcards: t.flashcards,
    questions: t.questions,
    ...pickActivities(t),
  };
}

// ── results ───────────────────────────────────────────────────────────────

export async function listStudentAttempts(familyId: string, studentId: string): Promise<AttemptDoc[]> {
  const snap = await getDocs(query(collection(db, `${fam(familyId)}/students/${studentId}/attempts`), orderBy("finishedAt", "desc")));
  return snap.docs.map((d) => d.data() as AttemptDoc);
}

export async function listStudentProgress(familyId: string, studentId: string): Promise<Record<string, ProgressDoc>> {
  const snap = await getDocs(collection(db, `${fam(familyId)}/students/${studentId}/progress`));
  return Object.fromEntries(snap.docs.map((d) => [d.id, d.data() as ProgressDoc]));
}

/** Parent picks the look of the child pages (students/{s}.theme). */
export function setStudentTheme(familyId: string, studentId: string, theme: string): Promise<void> {
  return updateDoc(doc(db, `${fam(familyId)}/students/${studentId}`), { theme });
}

/** Parent switch: the child may see all school grades. */
/** Parent's settings of learning activities and the grade (ADR-028). */
export function setLearning(familyId: string, studentId: string, learning: LearningSettings, grade?: number): Promise<void> {
  return updateDoc(doc(db, `${fam(familyId)}/students/${studentId}`), { learning, ...(grade ? { grade } : {}) });
}

export function setShowGrades(familyId: string, studentId: string, on: boolean): Promise<void> {
  return updateDoc(doc(db, `${fam(familyId)}/students/${studentId}`), { showGrades: on });
}

/** Parent prepares a short revision: the child sees it first on the home page. No attempt is created. */
export function setStudentFocus(familyId: string, studentId: string, focus: StudentFocus | null): Promise<void> {
  return updateDoc(doc(db, `${fam(familyId)}/students/${studentId}`), { focus: focus ?? deleteField() });
}

export interface ReviewDoc {
  attemptId: string;
  questionId: string;
  /** partial = part of the answer is right (counts as half in the parent's history). */
  outcome: ReviewOutcome;
  /** Short feedback for the child. */
  feedback?: string;
  gradedAt: unknown;
}

export type ReviewOutcome = "correct" | "partial" | "incorrect";

export async function listReviews(familyId: string, studentId: string): Promise<Record<string, ReviewDoc>> {
  const snap = await getDocs(collection(db, `${fam(familyId)}/students/${studentId}/reviews`));
  return Object.fromEntries(snap.docs.map((d) => [d.id, d.data() as ReviewDoc]));
}

export const reviewId = (attemptId: string, questionId: string) => `${attemptId}_${questionId}`;

/** Parent's grade of an answer in review. Immutable by rules, one per answer. */
export function saveReview(familyId: string, studentId: string, attemptId: string, questionId: string, outcome: ReviewOutcome, feedback = ""): Promise<void> {
  return setDoc(doc(db, `${fam(familyId)}/students/${studentId}/reviews/${reviewId(attemptId, questionId)}`), {
    attemptId,
    questionId,
    outcome,
    ...(feedback.trim() ? { feedback: feedback.trim().slice(0, 500) } : {}),
    gradedAt: serverTimestamp(),
  });
}

// ── export ────────────────────────────────────────────────────────────────

function encode(value: unknown): unknown {
  if (value instanceof Timestamp) return { __ts: value.toDate().toISOString() };
  if (Array.isArray(value)) return value.map(encode);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, encode(v)]));
  return value;
}

/** Client-side family export in the rsp.backup v1 format (same as tools/admin). */
export async function exportFamily(familyId: string, studentIds: string[]): Promise<string> {
  const documents: { path: string; data: unknown }[] = [];
  const add = async (path: string) => {
    const snap = await getDocs(collection(db, path));
    snap.docs.forEach((d) => documents.push({ path: `${path}/${d.id}`, data: encode(d.data()) }));
  };
  const famSnap = await getDoc(doc(db, fam(familyId)));
  if (famSnap.exists()) documents.push({ path: fam(familyId), data: encode(famSnap.data()) });
  await add(`${fam(familyId)}/students`);
  await add(`${fam(familyId)}/topics`);
  for (const s of studentIds) {
    for (const sub of ["attempts", "progress", "reviews", "school"]) await add(`${fam(familyId)}/students/${s}/${sub}`);
  }
  return JSON.stringify({ schema: "rsp.backup", schemaVersion: 1, exportedAt: new Date().toISOString(), familyId, documents }, null, 2);
}

export function exportTopicsAsPackage(topics: Topic[]): string {
  return JSON.stringify(
    {
      schema: "rsp.package",
      schemaVersion: 1,
      generatedAt: new Date().toISOString(),
      generator: { tool: "studijni-koutek-export", sources: [] },
      topics: topics.map(topicToPackageTopic),
    },
    null,
    2,
  );
}

export function download(filename: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
