// Moje návyky storage (ADR-024).
import type { HabitDoc, HabitLog } from "@sk/practice";
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, where } from "firebase/firestore";
import { db } from "../firebase";

export type Habit = HabitDoc & { id: string };
const fam = (f: string) => `families/${f}`;
const clean = <T,>(o: T): T => JSON.parse(JSON.stringify(o)) as T; // Firestore rejects undefined

export async function listChildHabits(f: string, studentId: string): Promise<Habit[]> {
  try {
    const snap = await getDocs(query(collection(db, `${fam(f)}/habits`), where("studentId", "==", studentId)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as HabitDoc) }));
  } catch {
    return [];
  }
}

export function saveHabit(f: string, id: string, h: HabitDoc): Promise<void> {
  return setDoc(doc(db, `${fam(f)}/habits/${id}`), clean(h));
}

const logs = (f: string, s: string) => collection(db, `${fam(f)}/students/${s}/habitLogs`);

export async function listLogs(f: string, s: string, habitId: string): Promise<HabitLog[]> {
  try {
    const snap = await getDocs(query(logs(f, s), where("habitId", "==", habitId)));
    return snap.docs.map((d) => d.data() as HabitLog).sort((a, b) => a.date.localeCompare(b.date));
  } catch {
    return [];
  }
}

/** One document per child, habit and day: repeated clicks and other devices overwrite the same record. */
export function saveLog(f: string, s: string, log: HabitLog): Promise<void> {
  return setDoc(doc(logs(f, s), `${log.habitId}_${log.date}`), clean(log));
}
export function clearLog(f: string, s: string, habitId: string, date: string): Promise<void> {
  return deleteDoc(doc(logs(f, s), `${habitId}_${date}`));
}

export async function getUnlocked(f: string, s: string, habitId: string): Promise<Record<string, string>> {
  try {
    const snap = await getDoc(doc(db, `${fam(f)}/students/${s}/habitProgress/${habitId}`));
    return (snap.data()?.unlocked as Record<string, string>) ?? {};
  } catch {
    return {};
  }
}
export function saveUnlocked(f: string, s: string, habitId: string, unlocked: Record<string, string>): Promise<void> {
  return setDoc(doc(db, `${fam(f)}/students/${s}/habitProgress/${habitId}`), { unlocked, updatedAt: new Date().toISOString() }).catch(() => undefined);
}
