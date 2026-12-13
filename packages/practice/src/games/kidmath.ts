// Math games with pictures for a beginning pupil (ADR-028, etapa 4): counting,
// comparing, number line and series; addition, subtraction and number bonds.
// Generated, so a math topic needs no extra data.
import { shuffle, type Rng } from "../random.js";
import type { ChoiceOpt, ChoiceTask } from "./tasks.js";

const THINGS = ["🍎", "⭐", "🐞", "🌼", "🍓", "🐟", "🎈", "🍄", "🐥", "🍐"];
const int = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
const pick = <T,>(rng: Rng, a: readonly T[]) => a[Math.floor(rng() * a.length)]!;

/** Number options around the right one, never negative or above the limit. */
function numberOptions(right: number, n: number, max: number, rng: Rng): ChoiceOpt[] {
  const set = new Set([right]);
  for (let d = 1; set.size < n && d <= max + 1; d++) {
    for (const v of shuffle([right - d, right + d], rng)) if (v >= 0 && v <= max && set.size < n) set.add(v);
  }
  return shuffle([...set].map((v) => ({ id: String(v), text: String(v) })), rng);
}

const group = (thing: string, n: number) => Array.from({ length: n }, () => thing).join("");

export const KID_MATH_SKILLS: Record<string, string> = {
  "mat-pocitani-do-10": "Počítání do 10",
  "mat-porovnavani-cisel": "Porovnávání čísel",
  "mat-ciselna-osa": "Číselná osa a řady",
  "mat-scitani-odcitani-do-10": "Sčítání a odčítání do 10",
  "mat-scitani-odcitani-do-20": "Sčítání a odčítání do 20",
  "mat-rozklad-cisel": "Rozklad čísel",
};

/** Counting, comparing, number line and series (Počítání obrázků). */
export function countingTasks(count: number, choices: number, level: number, rng: Rng): ChoiceTask[] {
  const max = level >= 3 ? 20 : 10;
  const out: ChoiceTask[] = [];
  for (let i = 0; i < count; i++) {
    const kind = i % 4;
    const thing = pick(rng, THINGS);
    if (kind === 0) {
      const n = int(rng, 1, Math.min(max, 10));
      out.push({ key: `count-${n}-${i}`, skillId: "mat-pocitani-do-10", prompt: "Kolik jich je?", show: { text: group(thing, n) }, speak: { text: "Kolik jich je?", lang: "cs" }, options: numberOptions(n, choices, 10, rng), correct: String(n) });
    } else if (kind === 1) {
      let a = int(rng, 1, 9), b = int(rng, 1, 9);
      if (level < 2 && a === b) b = a === 9 ? 8 : a + 1;
      const right = a > b ? ">" : a < b ? "<" : "=";
      out.push({ key: `cmp-${a}-${b}-${i}`, skillId: "mat-porovnavani-cisel", prompt: "Porovnej: větší, menší, nebo rovno?", show: { text: `${a}  ?  ${b}` }, speak: { text: `${a} a ${b}`, lang: "cs" }, options: [{ id: "<", text: "<" }, { id: "=", text: "=" }, { id: ">", text: ">" }], correct: right });
    } else if (kind === 2) {
      const start = int(rng, 0, max - 4);
      const gap = int(rng, 1, 3);
      const seq = [0, 1, 2, 3].map((k) => start + k);
      const right = seq[gap]!;
      out.push({ key: `seq-${start}-${gap}-${i}`, skillId: "mat-ciselna-osa", prompt: "Které číslo chybí?", show: { text: seq.map((v, k) => (k === gap ? "?" : String(v))).join("  ") }, options: numberOptions(right, choices, max, rng), correct: String(right) });
    } else {
      const n = int(rng, 1, max - 1);
      const line = Array.from({ length: Math.min(max, 10) + 1 }, (_, k) => (k === n ? "🔻" : "·")).join(" ");
      const scale = max > 10 ? `0 … ${max}` : "0 1 2 3 4 5 6 7 8 9 10";
      if (max > 10) {
        out.push({ key: `seq2-${n}-${i}`, skillId: "mat-ciselna-osa", prompt: "Které číslo je hned za?", show: { text: `${n} → ?` }, options: numberOptions(n + 1, choices, max, rng), correct: String(n + 1) });
      } else {
        out.push({ key: `line-${n}-${i}`, skillId: "mat-ciselna-osa", prompt: "Na kterém čísle je šipka?", show: { text: `${line}\n${scale}` }, options: numberOptions(n, choices, 10, rng), correct: String(n) });
      }
    }
  }
  return out;
}

/** Addition, subtraction and number bonds within 10 or 20 (Sčítání a odčítání do 20). */
export function sumTasks(count: number, choices: number, level: number, rng: Rng): ChoiceTask[] {
  const max = level >= 3 ? 20 : 10;
  const skill = max === 20 ? "mat-scitani-odcitani-do-20" : "mat-scitani-odcitani-do-10";
  const out: ChoiceTask[] = [];
  for (let i = 0; i < count; i++) {
    const thing = pick(rng, THINGS);
    const kind = i % 3;
    if (kind === 0) {
      const a = int(rng, 1, max - 1), b = int(rng, 1, max - a);
      out.push({ key: `add-${a}-${b}`, skillId: skill, prompt: "Kolik je dohromady?", show: { text: `${a} + ${b} = ?${a + b <= 10 ? `\n${group(thing, a)} ${group(thing, b)}` : ""}` }, speak: { text: `${a} plus ${b}`, lang: "cs" }, options: numberOptions(a + b, choices, max, rng), correct: String(a + b) });
    } else if (kind === 1) {
      const a = int(rng, 2, max), b = int(rng, 1, a - 1);
      out.push({ key: `sub-${a}-${b}`, skillId: skill, prompt: "Kolik zbude?", show: { text: `${a} − ${b} = ?${a <= 10 ? `\n${group(thing, a - b)}${"✖️".repeat(b)}` : ""}` }, speak: { text: `${a} mínus ${b}`, lang: "cs" }, options: numberOptions(a - b, choices, max, rng), correct: String(a - b) });
    } else {
      const total = int(rng, 3, 10), a = int(rng, 1, total - 1);
      out.push({ key: `bond-${total}-${a}`, skillId: "mat-rozklad-cisel", prompt: "Rozlož číslo.", show: { text: `${total} = ${a} + ?` }, speak: { text: `${total} je ${a} a kolik?`, lang: "cs" }, options: numberOptions(total - a, choices, 10, rng), correct: String(total - a) });
    }
  }
  return out;
}
