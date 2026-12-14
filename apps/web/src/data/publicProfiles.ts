// Public list of profiles for the picker (ADR-029): any device shows the tree
// with the children without a parent setting it up. Only names, grades and
// avatars; everything else stays behind sign-in.
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import { AVATARS, type DeviceProfile } from "../device";
import type { Student } from "./repo";

/** Family of this app from the build (.env.local VITE_FAMILY_ID). */
export const PUBLIC_FAMILY = (import.meta.env.VITE_FAMILY_ID as string | undefined) ?? "";

const ref = (f: string) => doc(db, `families/${f}/public/profiles`);

export async function loadPublicProfiles(familyId: string): Promise<DeviceProfile[] | null> {
  try {
    const s = await getDoc(ref(familyId));
    const p = s.exists() ? (s.data().profiles as DeviceProfile[] | undefined) : undefined;
    return Array.isArray(p) && p.length ? p : null;
  } catch {
    return null;
  }
}

export const toProfiles = (students: Student[]): DeviceProfile[] =>
  students.map((s, i) => ({ studentId: s.id, displayName: s.displayName, grade: s.grade, avatar: s.avatar ?? AVATARS[i % AVATARS.length]! }));

/** The parent keeps the list current (written only when it changed). */
export async function publishProfiles(familyId: string, students: Student[]): Promise<void> {
  const next = toProfiles(students);
  const now = await loadPublicProfiles(familyId);
  if (JSON.stringify(now) === JSON.stringify(next)) return;
  await setDoc(ref(familyId), { profiles: next, updatedAt: serverTimestamp() });
}
