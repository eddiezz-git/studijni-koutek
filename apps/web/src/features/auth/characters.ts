// Which illustrated character stands for which child on the profile picker (ADR-027).
// Fox and rabbit come from the saved avatar; children without one of them get
// the free characters in a stable order (higher grade first, then id). More
// children than characters keep their emoji avatar.

export type Character = "fox" | "rabbit";

export interface CharacterInput {
  studentId: string;
  avatar: string;
  grade: number;
}

const BY_AVATAR: Record<string, Character> = { "🦊": "fox", "🐰": "rabbit", "🐇": "rabbit" };
const ORDER: Character[] = ["fox", "rabbit"];

/** Stable order of children on the picker: higher grade first, then id. */
export function pickerOrder<T extends CharacterInput>(profiles: T[]): T[] {
  return [...profiles].sort((a, b) => b.grade - a.grade || a.studentId.localeCompare(b.studentId));
}

export function assignCharacters(profiles: CharacterInput[]): Map<string, Character | null> {
  const out = new Map<string, Character | null>();
  const taken = new Set<Character>();
  const ordered = pickerOrder(profiles);
  for (const p of ordered) {
    const c = BY_AVATAR[p.avatar];
    if (c && !taken.has(c)) {
      out.set(p.studentId, c);
      taken.add(c);
    }
  }
  for (const p of ordered) {
    if (out.has(p.studentId)) continue;
    const free = ORDER.find((c) => !taken.has(c)) ?? null;
    out.set(p.studentId, free);
    if (free) taken.add(free);
  }
  return out;
}
