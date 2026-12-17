// Math with pictures for a first grader who does not read yet (ADR-028, ADR-030):
// objects (apples, stars, ladybirds…) together with digits, every task read aloud.
// Generated, so it needs no imported data. Up to 10, or 20 for an advanced level.
import { shuffle, type Rng } from "../random.js";
import type { ChoiceOpt, ChoiceTask } from "./tasks.js";

/** Objects with the Czech word for "how many …" (genitive plural). */
const THINGS: { e: string; many: string }[] = [
  { e: "🍎", many: "jablíček" },
  { e: "⭐", many: "hvězdiček" },
  { e: "🐞", many: "berušek" },
  { e: "🌼", many: "kytiček" },
  { e: "🍓", many: "jahod" },
  { e: "🐟", many: "rybiček" },
  { e: "🎈", many: "balónků" },
  { e: "🍄", many: "hříbků" },
  { e: "🐥", many: "kuřátek" },
  { e: "🍐", many: "hrušek" },
];
const int = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
const pick = <T,>(rng: Rng, a: readonly T[]) => a[Math.floor(rng() * a.length)]!;

/** Objects in rows of five, easy to count. */
export function group(e: string, n: number): string {
  const rows: string[] = [];
  for (let i = 0; i < n; i += 5) rows.push(Array.from({ length: Math.min(5, n - i) }, () => e).join(""));
  return rows.join("\n");
}

/** Number options around the right one, never below 0 or above the limit, never twice. */
function numberOptions(right: number, n: number, max: number, rng: Rng, min = 0): ChoiceOpt[] {
  const set = new Set([right]);
  for (let d = 1; set.size < n && d <= max + 1; d++) {
    for (const v of shuffle([right - d, right + d], rng)) if (v >= min && v <= max && set.size < n) set.add(v);
  }
  return shuffle([...set].map((v) => ({ id: String(v), text: String(v) })), rng);
}

export const KID_MATH_SKILLS: Record<string, string> = {
  "mat-pocitani-do-10": "Počítání do 10",
  "mat-porovnavani-cisel": "Porovnávání čísel",
  "mat-ciselna-osa": "Číselná řada",
  "mat-scitani-odcitani-do-10": "Sčítání a odčítání do 10",
  "mat-scitani-odcitani-do-20": "Sčítání a odčítání do 20",
  "mat-rozklad-cisel": "Rozklad čísel",
};

/**
 * Counting and numbers (Počítej): count the objects and pick the digit; find
 * the picture with a given number; where are more; which number comes next.
 */
export function countingTasks(count: number, choices: number, level: number, rng: Rng): ChoiceTask[] {
  const max = level >= 3 ? 20 : 10;
  const top = Math.min(max, 10); // pictures stay countable
  const k = Math.max(2, Math.min(4, choices));
  const out: ChoiceTask[] = [];
  for (let i = 0; i < count; i++) {
    const t = pick(rng, THINGS);
    const kind = i % 4;
    if (kind === 0) {
      const n = int(rng, 1, top);
      out.push({ key: `count-${n}-${i}`, skillId: "mat-pocitani-do-10", prompt: "Kolik jich je?", show: { text: group(t.e, n) }, speak: { text: `Kolik je tu ${t.many}?`, lang: "cs" }, options: numberOptions(n, k, top, rng, 1), correct: String(n) });
    } else if (kind === 1) {
      const n = int(rng, 1, top);
      const others = numberOptions(n, k, top, rng, 1).filter((o) => o.id !== String(n)).slice(0, k - 1).map((o) => Number(o.id));
      const opts = shuffle([n, ...others], rng).map((v) => ({ id: String(v), text: group(t.e, v) }));
      out.push({ key: `find-${n}-${i}`, skillId: "mat-pocitani-do-10", prompt: `Kde je ${n}?`, show: { text: String(n) }, speak: { text: `Kde je ${n}? Najdi správný obrázek.`, lang: "cs" }, options: opts, correct: String(n) });
    } else if (kind === 2) {
      let a = int(rng, 1, top);
      let b = int(rng, 1, top);
      if (a === b) b = a === top ? a - 1 : a + 1;
      [a, b] = [Math.min(a, b), Math.max(a, b)];
      const opts = shuffle([a, b], rng).map((v) => ({ id: String(v), text: group(t.e, v) }));
      out.push({ key: `more-${a}-${b}-${i}`, skillId: "mat-porovnavani-cisel", prompt: "Kde je víc?", speak: { text: `Kde je víc ${t.many}?`, lang: "cs" }, options: opts, correct: String(b) });
    } else {
      const start = int(rng, 1, max - 3);
      const seq = [start, start + 1, start + 2];
      out.push({ key: `next-${start}-${i}`, skillId: "mat-ciselna-osa", prompt: "Které číslo je další?", show: { text: `${seq.join("  ")}  ?` }, speak: { text: `${seq.join(", ")}, a dál?`, lang: "cs" }, options: numberOptions(start + 3, k, max, rng, 1), correct: String(start + 3) });
    }
  }
  return out;
}

/** Adding and taking away with pictures (Počítání do 10, or 20 for an advanced level). */
export function sumTasks(count: number, choices: number, level: number, rng: Rng): ChoiceTask[] {
  const max = level >= 3 ? 20 : 10;
  const skill = max === 20 ? "mat-scitani-odcitani-do-20" : "mat-scitani-odcitani-do-10";
  const k = Math.max(2, Math.min(4, choices));
  const out: ChoiceTask[] = [];
  for (let i = 0; i < count; i++) {
    const t = pick(rng, THINGS);
    const kind = i % 3;
    if (kind === 0) {
      const a = int(rng, 1, max - 1), b = int(rng, 1, max - a);
      const pic = a + b <= 10 ? `${group(t.e, a)}\n➕\n${group(t.e, b)}\n` : "";
      out.push({ key: `add-${a}-${b}`, skillId: skill, prompt: "Kolik je dohromady?", show: { text: `${pic}${a} + ${b} = ?` }, speak: { text: `${a} plus ${b}. Kolik je to dohromady?`, lang: "cs" }, options: numberOptions(a + b, k, max, rng), correct: String(a + b) });
    } else if (kind === 1) {
      const a = int(rng, 2, max), b = int(rng, 1, a - 1);
      // Taken-away objects are crossed out.
      const pic = a <= 10 ? `${group(t.e, a - b)}${a - b ? " " : ""}${"❌".repeat(b)}\n` : "";
      out.push({ key: `sub-${a}-${b}`, skillId: skill, prompt: "Kolik zbude?", show: { text: `${pic}${a} − ${b} = ?` }, speak: { text: `${a} mínus ${b}. Kolik zbude?`, lang: "cs" }, options: numberOptions(a - b, k, max, rng), correct: String(a - b) });
    } else {
      const total = int(rng, 3, Math.min(10, max)), a = int(rng, 1, total - 1);
      out.push({ key: `bond-${total}-${a}`, skillId: "mat-rozklad-cisel", prompt: `Kolik chybí do ${total}?`, show: { text: `${group(t.e, a)}\n${a} + ? = ${total}` }, speak: { text: `Máme ${a}. Kolik přidáme, aby to bylo ${total}?`, lang: "cs" }, options: numberOptions(total - a, k, 10, rng, 1), correct: String(total - a) });
    }
  }
  return out;
}
