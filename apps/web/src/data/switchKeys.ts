// Password-free switching from the parent to a child on any device (ADR-025).
// families/{f}/secrets/childKeys holds each child's password; only the parent can read it.
import { doc, getDoc, setDoc, deleteField, updateDoc } from "firebase/firestore";
import { db } from "../firebase";

const ref = (f: string) => doc(db, `families/${f}/secrets/childKeys`);

export async function getChildKeys(f: string): Promise<Record<string, string>> {
  try {
    const snap = await getDoc(ref(f));
    return (snap.data()?.keys as Record<string, string>) ?? {};
  } catch {
    return {};
  }
}

export async function setChildKey(f: string, studentId: string, password: string | null): Promise<void> {
  if (password === null) return updateDoc(ref(f), { [`keys.${studentId}`]: deleteField() }).catch(() => undefined);
  await setDoc(ref(f), { keys: { [studentId]: password } }, { merge: true });
}
