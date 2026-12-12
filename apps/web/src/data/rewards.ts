// Daily stars and the forest collection (ADR-017).
import type { AttemptDoc, CollectionDoc, DailyDoc } from "@sk/schema";
import { collection, doc, getDocs, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../firebase";

const base = (f: string, s: string) => `families/${f}/students/${s}`;

/** Local date YYYY-MM-DD (the child's day, not UTC). */
export function todayIso(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export async function listDaily(f: string, s: string): Promise<DailyDoc[]> {
  try {
    const snap = await getDocs(collection(db, `${base(f, s)}/daily`));
    return snap.docs.map((d) => d.data() as DailyDoc).sort((a, b) => a.date.localeCompare(b.date));
  } catch {
    return [];
  }
}

export async function listCollection(f: string, s: string): Promise<CollectionDoc[]> {
  try {
    const snap = await getDocs(collection(db, `${base(f, s)}/collection`));
    return snap.docs.map((d) => d.data() as CollectionDoc).sort((a, b) => a.slot - b.slot);
  } catch {
    return [];
  }
}

/**
 * Claim today's star for a finished daily challenge. The document id is the date,
 * and the rules allow only create: a second claim (refresh, second device) is
 * rejected, so the star is counted once. Resolves true when this call got it.
 */
export async function claimDaily(f: string, s: string, topicId: string, attemptId: string): Promise<boolean> {
  const date = todayIso();
  try {
    await setDoc(doc(db, `${base(f, s)}/daily/${date}`), { date, topicId, attemptId, at: serverTimestamp() });
    return true;
  } catch {
    return false;
  }
}

export async function pickAnimal(f: string, s: string, slot: number, animal: string): Promise<boolean> {
  try {
    await setDoc(doc(db, `${base(f, s)}/collection/${slot}`), { slot, animal, at: serverTimestamp() });
    return true;
  } catch {
    return false;
  }
}

/**
 * Stars of a child: stars from attempts finished before the first daily star
 * (the old reward system, kept) plus one per daily star. Attempts after the
 * switch do not add stars, so nothing is counted twice.
 */
export function totalStars(attempts: AttemptDoc[], daily: DailyDoc[]): { total: number; legacy: number; daily: number } {
  const first = daily[0]?.date;
  const legacy = attempts
    .filter((a) => {
      if (!first) return true;
      const t = (a.finishedAt as { toDate?: () => Date })?.toDate?.();
      return t ? todayIso(t) < first : true;
    })
    .reduce((n, a) => n + (a.stars ?? 0), 0);
  return { total: legacy + daily.length, legacy, daily: daily.length };
}

export const FOREST_ANIMALS = ["🦊", "🦔", "🐿️", "🦉", "🦌", "🐻", "🐗", "🐺", "🦡", "🐇", "🐸", "🦫", "🐞", "🦋", "🐌", "🦇"];
export const STARS_PER_ANIMAL = 5;
