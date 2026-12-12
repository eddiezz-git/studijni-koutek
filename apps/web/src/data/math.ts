// Matematická rozcvička storage (ADR-023): families/{f}/students/{s}/math/state.
import { emptyMathState, type MathSettings, type MathState } from "@sk/practice";
import { deleteField, doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { db } from "../firebase";

const ref = (f: string, s: string) => doc(db, `families/${f}/students/${s}/math/state`);

export async function loadMath(f: string, s: string): Promise<MathState> {
  try {
    const snap = await getDoc(ref(f, s));
    return snap.exists() ? { ...emptyMathState(), ...(snap.data() as MathState) } : emptyMathState();
  } catch {
    return emptyMathState();
  }
}

/** One write per finished training (offline it waits in the queue). */
export function saveMath(f: string, s: string, state: MathState): Promise<void> {
  const { updatedAt: _u, ...rest } = state;
  return setDoc(ref(f, s), JSON.parse(JSON.stringify({ ...rest, updatedAt: new Date().toISOString() }))).catch(() => undefined);
}

/** Last settings per child on this device (also kept in the state document). */
export function rememberSettings(studentId: string, s: MathSettings): void {
  try { localStorage.setItem(`sk.math.${studentId}`, JSON.stringify(s)); } catch { /* private mode */ }
}
export function rememberedSettings(studentId: string): MathSettings | null {
  try { const v = localStorage.getItem(`sk.math.${studentId}`); return v ? (JSON.parse(v) as MathSettings) : null; } catch { return null; }
}

export interface MathChallenge { categories: string[]; tables: number[]; count: number; mode: string; setAt: string; label: string }

export function setMathChallenge(f: string, studentId: string, c: MathChallenge | null): Promise<void> {
  return updateDoc(doc(db, `families/${f}/students/${studentId}`), { mathChallenge: c ?? deleteField() });
}

export function activeMathChallenge(c?: MathChallenge | null): MathChallenge | null {
  if (!c) return null;
  return Date.now() - Date.parse(c.setAt) < 14 * 86_400_000 ? c : null;
}
