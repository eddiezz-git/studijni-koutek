// The only module that talks to Firestore (ARCHITECTURE.md: repository layer).
import type { AttemptDoc, ProgressDoc, StudentDoc, TopicDoc } from "@sk/schema";
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "../firebase";

export type Topic = TopicDoc & { id: string };
export type Student = StudentDoc & { id: string };

const fam = (f: string) => `families/${f}`;

/** The child picks its animal guide (rules allow the child to change only avatar, theme and guide). */
export function setOwnGuide(familyId: string, studentId: string, guide: string): Promise<void> {
  return updateDoc(doc(db, `families/${familyId}/students/${studentId}`), { guide }).catch(() => undefined);
}

export async function listStudents(familyId: string): Promise<Student[]> {
  const snap = await getDocs(collection(db, `${fam(familyId)}/students`));
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as StudentDoc) }));
}

export async function getStudent(familyId: string, studentId: string): Promise<Student | null> {
  const snap = await getDoc(doc(db, `${fam(familyId)}/students/${studentId}`));
  return snap.exists() ? { id: snap.id, ...(snap.data() as StudentDoc) } : null;
}

/** Live list of approved topics for a child; the query mirrors the security rule. */
export function watchStudentTopics(
  familyId: string,
  studentId: string,
  onData: (topics: Topic[], fromCache: boolean) => void,
  onError: (e: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, `${fam(familyId)}/topics`),
    where("status", "==", "approved"),
    where("studentIds", "array-contains", studentId),
    orderBy("updatedAt", "desc"),
  );
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as TopicDoc) })), snap.metadata.fromCache),
    onError,
  );
}

export async function getTopic(familyId: string, topicId: string): Promise<Topic | null> {
  const snap = await getDoc(doc(db, `${fam(familyId)}/topics/${topicId}`));
  return snap.exists() ? { id: snap.id, ...(snap.data() as TopicDoc) } : null;
}

export async function getProgress(familyId: string, studentId: string, topicId: string): Promise<ProgressDoc | null> {
  try {
    const snap = await getDoc(doc(db, `${fam(familyId)}/students/${studentId}/progress/${topicId}`));
    return snap.exists() ? (snap.data() as ProgressDoc) : null;
  } catch {
    return null; // offline and not cached yet
  }
}

export function saveProgress(familyId: string, studentId: string, topicId: string, progress: ProgressDoc): Promise<void> {
  return setDoc(doc(db, `${fam(familyId)}/students/${studentId}/progress/${topicId}`), progress);
}

/**
 * Write a finished attempt. Offline the write is queued by Firestore and the
 * promise resolves after the server confirms, so callers must not await it
 * before showing results.
 */
export function saveAttempt(familyId: string, attempt: Omit<AttemptDoc, "startedAt" | "finishedAt"> & { startedAt: Date; finishedAt: Date }): Promise<void> {
  const data: AttemptDoc = {
    ...attempt,
    startedAt: Timestamp.fromDate(attempt.startedAt),
    finishedAt: Timestamp.fromDate(attempt.finishedAt),
  };
  return setDoc(doc(db, `${fam(familyId)}/students/${attempt.studentId}/attempts/${attempt.id}`), data);
}

export async function listAttempts(familyId: string, studentId: string, topicId?: string): Promise<AttemptDoc[]> {
  const base = collection(db, `${fam(familyId)}/students/${studentId}/attempts`);
  const q = topicId ? query(base, where("topicId", "==", topicId), orderBy("finishedAt", "desc")) : query(base, orderBy("finishedAt", "desc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as AttemptDoc);
}

/** All progress documents of a child, keyed by topic ID (home page records). */
export async function listProgress(familyId: string, studentId: string): Promise<Record<string, ProgressDoc>> {
  try {
    const snap = await getDocs(collection(db, `${fam(familyId)}/students/${studentId}/progress`));
    return Object.fromEntries(snap.docs.map((d) => [d.id, d.data() as ProgressDoc]));
  } catch {
    return {};
  }
}
