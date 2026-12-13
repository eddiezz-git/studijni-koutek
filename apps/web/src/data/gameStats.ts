// Game statistics and badges of a child: families/{f}/students/{s}/games/stats (ADR-028, etapa 5).
import { applyGame, emptyStats, type GameOutcome, type GameStats } from "@sk/practice";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../firebase";

const ref = (f: string, s: string) => doc(db, `families/${f}/students/${s}/games/stats`);

export async function loadGameStats(f: string, s: string): Promise<GameStats> {
  try {
    const snap = await getDoc(ref(f, s));
    return snap.exists() ? { ...emptyStats(), ...(snap.data() as GameStats) } : emptyStats();
  } catch {
    return emptyStats();
  }
}

/** One read and one write per finished game; badges are only added (the rules check it). */
export async function recordGameStats(f: string, s: string, o: GameOutcome) {
  const prev = await loadGameStats(f, s);
  const r = applyGame(prev, o);
  await setDoc(ref(f, s), r.stats).catch(() => undefined);
  return r;
}
