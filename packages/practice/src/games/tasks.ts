// Tasks of the language and logic games (ADR-028, etapa 3). Every task has one
// right answer; distractors never equal it.
import { shuffle, type Rng } from "../random.js";
import type { EffectiveLearning } from "./profile.js";
import { norm, type Material, type WordMat } from "./material.js";
import { countingTasks, sumTasks } from "./kidmath.js";

export interface ChoiceOpt { id: string; text: string; emoji?: string }
export interface ChoiceTask {
  key: string;
  skillId?: string;
  prompt: string;
  /** Big picture or word shown with the prompt. */
  show?: { emoji?: string; text?: string };
  /** Read aloud: what and in which language. A listening task hides the word. */
  speak?: { text: string; lang: string };
  listen?: boolean;
  options: ChoiceOpt[];
  correct: string;
  /** Options are big pictures. */
  pictures?: boolean;
  explanation?: string;
}
export interface TypeTask {
  key: string;
  skillId?: string;
  prompt: string;
  show?: { emoji?: string; text?: string };
  /** Clues of a detective task: the first one is shown, the next ones are hints. */
  clues?: string[];
  accepted: string[];
  hints: string[];
  lang: string;
  explanation?: string;
}
export interface BuildTask { key: string; skillId?: string; prompt: string; show?: { emoji?: string; text?: string }; parts: string[]; extra: string[]; joiner: "" | " "; upper?: boolean; speak?: { text: string; lang: string } }
export interface FixTask { key: string; skillId?: string; tokens: string[]; wrongFrom: number; wrongTo: number; correct: string; explanation?: string }
export interface ImageTask {
  key: string;
  skillId?: string;
  imageId: string;
  title: string;
  regions: { id: string; label: string; accepted?: string[]; x: number; y: number; w: number; h: number }[];
  /** Region asked about. */
  target: string;
  /** tap: find the region of a label; name: write the label of a marked region. */
  mode: "tap" | "name";
}
export interface ExplainTask { key: string; skillId?: string; prompt: string; sample: string; explanation?: string }

export type TaskRounds =
  | { kind: "choice"; tasks: ChoiceTask[] }
  | { kind: "type"; tasks: TypeTask[] }
  | { kind: "build"; tasks: BuildTask[] }
  | { kind: "fix"; tasks: FixTask[] }
  | { kind: "explain"; tasks: ExplainTask[] }
  | { kind: "image"; tasks: ImageTask[] };

const CZ_ALPHABET = "abcdefghijklmnoprstuvz".split("");
const SAFE_CS = new Set("abdefhjklmnoprstuvz".split(""));
const SAFE_EN = new Set("abcdefghjklmnoprstuvwz".split(""));

/** First letter as a child writes it: "Ch" counts as one letter in Czech. */
export function firstLetter(word: string, lang: string): string {
  const w = word.trim();
  if (lang === "cs" && /^ch/i.test(w)) return "Ch";
  return w.charAt(0).toUpperCase();
}

function letterOptions(correct: string, n: number, rng: Rng, lower = false): ChoiceOpt[] {
  const pool = shuffle(CZ_ALPHABET.filter((l) => l.toUpperCase() !== correct.toUpperCase()), rng).slice(0, n - 1);
  const fmt = (l: string) => (lower ? l.toLowerCase() : l.toUpperCase());
  return shuffle([correct, ...pool].map((l) => ({ id: fmt(l), text: fmt(l) })), rng);
}

/** Other answers of the same kind as distractors (never equal to the right one). */
function distract(right: string, pool: string[], n: number, rng: Rng): string[] {
  const seen = new Set([norm(right)]);
  const out: string[] = [];
  for (const p of shuffle(pool, rng)) {
    if (out.length >= n) break;
    if (seen.has(norm(p))) continue;
    seen.add(norm(p));
    out.push(p);
  }
  return out;
}

const choices = (l: EffectiveLearning, level: number) => Math.max(l.def.choices.min, Math.min(l.def.choices.max, l.def.choices.min + level - 1));

const pictureWords = (m: Material) => m.words.filter((w) => w.emoji);
const czechPictureWords = (m: Material) => m.words.filter((w) => w.emoji && w.czech && /^[a-záčďéěíňóřšťúůýž]+$/i.test(w.czech));
const englishWords = (m: Material) => m.words.filter((w) => w.lang === "en" && (w.translation || w.emoji));

/** Amounts for the registry (how many tasks a topic gives). */
export const taskAmount = {
  letters: (m: Material) => czechPictureWords(m).length,
  missing: (m: Material) => m.words.filter((w) => /^[a-záčďéěíňóřšťúůýž]{3,8}$/i.test(w.word) && (w.emoji || w.czech)).length,
  syllables: (m: Material) => m.words.filter((w) => w.syllables).length,
  listen: (m: Material) => pictureWords(m).length,
  vocab: (m: Material) => englishWords(m).length,
  pictures: (m: Material) => pictureWords(m).filter((w) => w.czech ?? w.word).length + m.images.reduce((n, a) => n + a.regions.length, 0),
  maps: (m: Material) => m.images.length,
  blanks: (m: Material) => m.blanks.length,
  spelling: (m: Material) => m.blanks.filter((b) => b.options).length,
  sentences: (m: Material) => m.sentences.length,
  errors: (m: Material) => m.errors.length,
  riddles: (m: Material) => m.riddles.length,
  opens: (m: Material) => m.opens.length,
};

const typingHints = (answer: string): string[] => {
  const a = answer.trim();
  const pattern = a.split("").map((c, i) => (i === 0 || c === " " ? c : "_")).join(" ");
  const n = a.replace(/\s/g, "").length;
  const word = n === 1 ? "písmeno" : n >= 2 && n <= 4 ? "písmena" : "písmen";
  return [`Začíná na „${a.charAt(0)}“.`, `Má ${n} ${word}: ${pattern}`, `Odpověď je „${a}“.`];
};

export function buildTasks(gameId: string, m: Material, l: EffectiveLearning, subject: string, rng: Rng, pickOrder: <T extends { key: string; skillId?: string }>(x: T[], n: number) => T[]): TaskRounds | null {
  const level = l.level(subject);
  const young = l.profile === "objevitel";
  const n = l.tasks;
  const k = choices(l, level);
  switch (gameId) {
    case "pismena": {
      const words = pickOrder(czechPictureWords(m), n);
      if (words.length < 3) return null;
      const tasks: ChoiceTask[] = words.map((w, i) => {
        const first = firstLetter(w.czech!, "cs");
        if (i % 3 === 2 && first !== "Ch") {
          return { key: `${w.key}#case`, ...(w.skillId ? { skillId: w.skillId } : {}), prompt: "Najdi malé písmeno.", show: { text: first }, speak: { text: first, lang: "cs" }, options: letterOptions(first, k, rng, true), correct: first.toLowerCase() };
        }
        const opts = first === "Ch" ? shuffle(["Ch", "C", "H"].slice(0, Math.max(2, k)).map((x) => ({ id: x, text: x })), rng) : letterOptions(first, k, rng);
        return { key: w.key, ...(w.skillId ? { skillId: w.skillId } : {}), prompt: "Na jaké písmeno začíná?", show: { emoji: w.emoji! }, speak: { text: w.czech!, lang: "cs" }, options: opts, correct: first };
      });
      return { kind: "choice", tasks };
    }
    case "doplnit-pismeno": {
      const words = pickOrder(m.words.filter((w) => /^[a-záčďéěíňóřšťúůýž]{3,8}$/i.test(w.word) && (w.emoji || w.czech)), n);
      const tasks: ChoiceTask[] = [];
      for (const w of words) {
        const safe = w.lang === "cs" ? SAFE_CS : SAFE_EN;
        const letters = w.word.toLowerCase().split("");
        const positions = letters.map((c, i) => (safe.has(c) && letters.indexOf(c) === letters.lastIndexOf(c) ? i : -1)).filter((i) => i >= 0);
        if (!positions.length) continue;
        const pos = positions[Math.floor(rng() * positions.length)]!;
        const right = letters[pos]!.toUpperCase();
        const masked = letters.map((c, i) => (i === pos ? "_" : c)).join("").toUpperCase();
        // A distractor must not make another real word: only letters not in the word.
        const opts = shuffle([right, ...shuffle([...safe].map((c) => c.toUpperCase()).filter((c) => !letters.includes(c.toLowerCase())), rng).slice(0, k - 1)].map((c) => ({ id: c, text: c })), rng);
        tasks.push({ key: w.key, ...(w.skillId ? { skillId: w.skillId } : {}), prompt: "Doplň písmenko.", show: { ...(w.emoji ? { emoji: w.emoji } : {}), text: masked }, speak: { text: w.word, lang: w.lang }, options: opts, correct: right });
      }
      return tasks.length >= 3 ? { kind: "choice", tasks } : null;
    }
    case "slabiky": {
      const words = pickOrder(m.words.filter((w) => w.syllables), n);
      const all = m.words.flatMap((w) => w.syllables ?? []);
      const tasks: BuildTask[] = words.map((w) => ({
        key: w.key, ...(w.skillId ? { skillId: w.skillId } : {}), prompt: "Slož slovo ze slabik.", ...(w.emoji ? { show: { emoji: w.emoji } } : {}),
        parts: w.syllables!, extra: level >= 2 ? distract(w.syllables![0]!, all.filter((s) => !w.syllables!.some((x) => norm(x) === norm(s))), 1, rng) : [], joiner: "", upper: true, speak: { text: w.word, lang: w.lang },
      }));
      return tasks.length >= 2 ? { kind: "build", tasks } : null;
    }
    case "poslech": {
      const words = pickOrder(pictureWords(m), n);
      const pool = pictureWords(m);
      if (words.length < 3 || pool.length < 3) return null;
      const tasks: ChoiceTask[] = words.map((w) => {
        if (!young && w.translation && w.lang !== "cs") {
          const others = distract(w.translation, pool.map((x) => x.translation ?? "").filter(Boolean), k - 1, rng);
          return { key: w.key, ...(w.skillId ? { skillId: w.skillId } : {}), prompt: "Poslechni si slovo a vyber, co znamená.", speak: { text: w.word, lang: w.lang }, listen: true, options: shuffle([w.translation, ...others].map((t) => ({ id: t, text: t })), rng), correct: w.translation };
        }
        const others = shuffle(pool.filter((x) => x.key !== w.key && x.emoji !== w.emoji), rng).slice(0, Math.min(k, 4) - 1);
        return { key: w.key, ...(w.skillId ? { skillId: w.skillId } : {}), prompt: young ? "Poslouchej a vyber obrázek." : "Poslechni si slovo a vyber obrázek.", speak: { text: w.word, lang: w.lang }, listen: true, pictures: true, options: shuffle([w, ...others].map((x) => ({ id: x.key, text: "", emoji: x.emoji! })), rng), correct: w.key };
      });
      return { kind: "choice", tasks };
    }
    case "slovicka": {
      const words = pickOrder(englishWords(m), n);
      if (words.length < 3) return null;
      if (young) {
        const pool = englishWords(m).map((w) => w.word);
        const tasks: ChoiceTask[] = words.filter((w) => w.emoji).map((w) => ({
          key: w.key, ...(w.skillId ? { skillId: w.skillId } : {}), prompt: "Jak se to řekne anglicky?", show: { emoji: w.emoji!, ...(w.czech ? { text: w.czech } : {}) },
          options: shuffle([w.word, ...distract(w.word, pool, k - 1, rng)].map((t) => ({ id: t, text: t })), rng), correct: w.word, speak: { text: w.word, lang: "en" },
        }));
        return tasks.length >= 3 ? { kind: "choice", tasks } : null;
      }
      const tasks: TypeTask[] = words.map((w) => ({
        key: w.key, ...(w.skillId ? { skillId: w.skillId } : {}), prompt: "Napiš anglicky:", show: { ...(w.emoji ? { emoji: w.emoji } : {}), text: w.translation ?? w.czech ?? "" },
        accepted: [w.word, ...(w.accepted ?? [])], hints: typingHints(w.word), lang: "en",
      }));
      return { kind: "type", tasks };
    }
    case "obrazky": {
      if (m.images.length) {
        // Interactive pictures: find the part (labels hidden, the child taps the place).
        const all = m.images.flatMap((a) => a.regions.map((r) => ({ key: `${a.key}/${r.id}`, a, r, ...(a.skillId ? { skillId: a.skillId } : {}) })));
        return { kind: "image", tasks: pickOrder(all, n).map(({ key, a, r }) => ({ key, ...(a.skillId ? { skillId: a.skillId } : {}), imageId: a.imageId, title: a.title, regions: a.regions, target: r.id, mode: "tap" as const })) };
      }
      return buildTasks("obrazky-emoji", m, l, subject, rng, pickOrder);
    }
    case "obrazky-emoji": {
      const pool = pictureWords(m).filter((w) => w.czech ?? w.word);
      const words = pickOrder(pool, n);
      if (words.length < 3) return null;
      const name = (w: WordMat) => (w.lang === "cs" ? w.word : w.czech ?? w.word);
      const tasks: ChoiceTask[] = words.map((w) => ({
        key: w.key, ...(w.skillId ? { skillId: w.skillId } : {}), prompt: young ? "Co je na obrázku?" : "Poznej, co je na obrázku.", show: { emoji: w.emoji! },
        options: shuffle([name(w), ...distract(name(w), pool.map(name), k - 1, rng)].map((t) => ({ id: t, text: t })), rng), correct: name(w),
      }));
      return { kind: "choice", tasks };
    }
    case "doplnovani":
    case "pravopis": {
      const src = gameId === "pravopis" ? m.blanks.filter((b) => b.options) : m.blanks;
      const blanks = pickOrder(src, n);
      if (blanks.length < 2) return null;
      if (gameId === "pravopis" || young) {
        return {
          kind: "choice",
          tasks: blanks.filter((b) => b.options).map((b) => ({
            key: b.key, ...(b.skillId ? { skillId: b.skillId } : {}), prompt: "Doplň správně.", show: { text: `${b.before}___${b.after}` },
            options: shuffle(b.options!.map((o) => ({ id: o, text: o })), rng), correct: b.options!.find((o) => b.accepted.some((a) => norm(a) === norm(o))) ?? b.accepted[0]!, ...(b.explanation ? { explanation: b.explanation } : {}),
          })),
        };
      }
      return {
        kind: "type",
        tasks: blanks.map((b) => ({ key: b.key, ...(b.skillId ? { skillId: b.skillId } : {}), prompt: "Doplň chybějící slovo.", show: { text: `${b.before}___${b.after}` }, accepted: b.accepted, hints: typingHints(b.accepted[0]!), lang: "cs", ...(b.explanation ? { explanation: b.explanation } : {}) })),
      };
    }
    case "anglicke-vety": {
      const ss = pickOrder(m.sentences, n);
      if (ss.length < 2) return null;
      const allWords = m.sentences.flatMap((s) => s.words);
      return {
        kind: "build",
        tasks: ss.map((s) => ({
          key: s.key, ...(s.skillId ? { skillId: s.skillId } : {}), prompt: "Slož větu.", ...(s.translation ? { show: { text: s.translation } } : {}),
          parts: s.words, extra: level >= 3 ? distract(s.words[0]!, allWords.filter((w) => !s.words.some((x) => norm(x) === norm(w))), 1, rng) : [], joiner: " ", speak: { text: s.words.join(" "), lang: s.lang },
        })),
      };
    }
    case "hledej-chybu": {
      const es = pickOrder(m.errors, n);
      if (es.length < 2) return null;
      return {
        kind: "fix",
        tasks: es.map((e) => {
          const start = e.text.indexOf(e.wrong);
          const before = e.text.slice(0, start).split(/\s+/).filter(Boolean);
          const wrongTokens = e.wrong.split(/\s+/).filter(Boolean);
          // Keep punctuation attached to the wrong word as part of the token text.
          const tokens = e.text.split(/\s+/).filter(Boolean);
          return { key: e.key, ...(e.skillId ? { skillId: e.skillId } : {}), tokens, wrongFrom: before.length, wrongTo: before.length + wrongTokens.length - 1, correct: e.correct, ...(e.explanation ? { explanation: e.explanation } : {}) };
        }),
      };
    }
    case "detektiv": {
      const rs = pickOrder(m.riddles, n);
      if (rs.length < 2) return null;
      if (young) {
        const pool = m.riddles.map((r) => r.answer);
        if (pool.length < 3) return null;
        return {
          kind: "choice",
          tasks: rs.map((r) => ({ key: r.key, ...(r.skillId ? { skillId: r.skillId } : {}), prompt: "Hádej, kdo nebo co to je.", show: { text: r.clues.join(" ") }, speak: { text: r.clues.join(" "), lang: "cs" }, options: shuffle([r.answer, ...distract(r.answer, pool, Math.min(k, pool.length) - 1, rng)].map((t) => ({ id: t, text: t })), rng), correct: r.answer })),
        };
      }
      return { kind: "type", tasks: rs.map((r) => ({ key: r.key, ...(r.skillId ? { skillId: r.skillId } : {}), prompt: "Kdo nebo co to je?", clues: r.clues, accepted: r.accepted, hints: r.clues.slice(1), lang: "cs" })) };
    }
    case "slepa-mapa": {
      const all = m.images.flatMap((a) => a.regions.map((r) => ({ key: `${a.key}/${r.id}`, a, r, ...(a.skillId ? { skillId: a.skillId } : {}) })));
      if (!all.length) return null;
      return { kind: "image", tasks: pickOrder(all, n).map(({ key, a, r }) => ({ key, ...(a.skillId ? { skillId: a.skillId } : {}), imageId: a.imageId, title: a.title, regions: a.regions, target: r.id, mode: young ? ("tap" as const) : ("name" as const) })) };
    }
    case "pocitani-obrazku":
      return { kind: "choice", tasks: countingTasks(n, Math.min(4, k), level, rng) };
    case "scitani-20":
      return { kind: "choice", tasks: sumTasks(n, Math.min(4, k), level, rng) };
    case "vysvetli": {
      const os = pickOrder(m.opens, Math.min(3, n));
      return os.length ? { kind: "explain", tasks: os.map((o) => ({ key: o.key, ...(o.skillId ? { skillId: o.skillId } : {}), prompt: o.prompt, sample: o.sample, ...(o.explanation ? { explanation: o.explanation } : {}) })) } : null;
    }
    default:
      return null;
  }
}
