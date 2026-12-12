// Matematická rozcvička (ADR-023): algorithmic task generators.
// Each category is a module with the same interface, so new ones (addition,
// units, fractions) can be added by registering another entry in CATEGORIES.
import type { Rng } from "../random.js";

export type MathCategory =
  | "mala-nasobilka" | "velka-nasobilka" | "deleni-male" | "deleni-velke"
  | "nasobeni-nuly" | "deleni-nuly" | "nasobeni-viceciferne" | "deleni-viceciferne"
  | "deleni-zbytek" | "mix";

/** How the task is asked. */
export type MathFormat = "result" | "missing-a" | "missing-b" | "compare" | "truefalse" | "choice";

export type MathAnswer =
  | { kind: "number"; value: number }
  | { kind: "remainder"; q: number; r: number }
  | { kind: "compare"; value: "<" | "=" | ">" }
  | { kind: "bool"; value: boolean };

export interface MathTask {
  /** Unique within a session. */
  id: string;
  category: MathCategory;
  /** Tracked fact: "m7x8", "d56:7" for tables, otherwise "category@difficulty". */
  fact: string;
  /** The underlying operation, for hints and the dots picture. */
  op: { kind: "mul" | "div"; a: number; b: number; c: number; r?: number };
  format: MathFormat;
  /** Text with Czech notation, "?" marks the gap. */
  text: string;
  answer: MathAnswer;
  /** Options for the "choice" format. */
  choices?: number[];
  difficulty: number;
  hints: string[];
  explanation: string;
}

export interface MathSettings {
  categories: MathCategory[];
  /** Selected tables 1–10 (small) or 11–20 (big). Empty = all. */
  tables: number[];
  /** Second factor up to 10 or 20 for the big table. */
  bigUpTo: 10 | 20;
  difficulty: 1 | 2 | 3;
  formats: MathFormat[];
  count: number;
}

export const COUNTS = [5, 10, 15, 20, 30, 50] as const;

/** Czech number formatting with a non-breaking space for thousands. */
export const fmt = (n: number) => (Math.abs(n) >= 10000 ? n.toLocaleString("cs-CZ").replace(/\s/g, " ") : String(n).replace(/(\d)(?=(\d{3})+$)/, "$1 "));

const int = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
const pickOne = <T,>(rng: Rng, a: readonly T[]) => a[Math.floor(rng() * a.length)]!;

/** Hints for a × b from a known neighbour: 7 × 8 → 7 × 7 = 49, + 7 = 56. */
export function mulHints(a: number, b: number): string[] {
  const c = a * b;
  if (b === 1) return [`Když násobíš jedničkou, číslo se nezmění.`, `${a} × 1 = ${a}.`];
  if (b === 10) return [`Násobení deseti: připiš k číslu nulu.`, `${a} × 10 = ${fmt(c)}.`];
  if (b === 2) return [`Krát dvě znamená zdvojnásobit.`, `${a} + ${a} = ${fmt(c)}.`];
  const base = b - 1;
  const bc = a * base;
  return [`Kolik je ${a} × ${base}?`, `${a} × ${base} je ${fmt(bc)}.`, `Přidej ještě jednou ${a}.`, `${fmt(bc)} + ${a} = ${fmt(c)}.`];
}

function divHints(c: number, a: number, q: number): string[] {
  return [`Kterým číslem musíš vynásobit ${a}, aby vzniklo ${fmt(c)}?`, `Zkus ${a} × ${Math.max(1, q - 1)} = ${fmt(a * Math.max(1, q - 1))}. Stačí to?`, `${a} × ${q} = ${fmt(c)}, takže ${fmt(c)} : ${a} = ${q}.`];
}

/** Turn a multiplication into a task in the requested format. */
function mulTask(cat: MathCategory, a: number, b: number, format: MathFormat, difficulty: number, rng: Rng, fact: string, hints?: string[]): Omit<MathTask, "id"> {
  const c = a * b;
  const h = hints ?? mulHints(a, b);
  const explanation = `${fmt(a)} × ${fmt(b)} = ${fmt(c)}.`;
  const base = { category: cat, fact, op: { kind: "mul" as const, a, b, c }, difficulty, hints: h, explanation };
  switch (format) {
    case "missing-a":
      return { ...base, format, text: `? × ${fmt(b)} = ${fmt(c)}`, answer: { kind: "number", value: a }, hints: [`Které číslo krát ${fmt(b)} dá ${fmt(c)}?`, ...h.slice(-1)] };
    case "missing-b":
      return { ...base, format, text: `${fmt(a)} × ? = ${fmt(c)}`, answer: { kind: "number", value: b }, hints: [`${fmt(a)} krát které číslo dá ${fmt(c)}?`, ...h.slice(-1)] };
    case "compare": {
      let a2 = a, b2 = b;
      for (let i = 0; i < 10 && a2 * b2 === c && rng() < 0.75; i++) { a2 = Math.max(1, a + int(rng, -1, 1)); b2 = Math.max(1, b + int(rng, -2, 2)); }
      const c2 = a2 * b2;
      const v = c < c2 ? "<" : c > c2 ? ">" : "=";
      return { ...base, format, text: `${fmt(a)} × ${fmt(b)}  ?  ${fmt(a2)} × ${fmt(b2)}`, answer: { kind: "compare", value: v }, hints: [`Vypočítej obě strany zvlášť.`, `${fmt(a)} × ${fmt(b)} = ${fmt(c)} a ${fmt(a2)} × ${fmt(b2)} = ${fmt(c2)}.`], explanation: `${fmt(c)} ${v} ${fmt(c2)}.` };
    }
    case "truefalse": {
      const truth = rng() < 0.5;
      const shown = truth ? c : c + pickOne(rng, [a, -a, b, -b, 1, -1, 10].filter((d) => c + d > 0 && d !== 0));
      return { ...base, format, text: `${fmt(a)} × ${fmt(b)} = ${fmt(shown)}`, answer: { kind: "bool", value: shown === c }, explanation: shown === c ? `Ano, ${explanation}` : `Ne, ${explanation}` };
    }
    case "choice": {
      const opts = new Set<number>([c]);
      for (const d of [a, -a, b, -b, 1, -1, 10, -10]) { if (opts.size >= 4) break; if (c + d > 0 && rng() < 0.7) opts.add(c + d); }
      for (let k = 2; opts.size < 3; k++) opts.add(c + k);
      const choices = [...opts].sort(() => rng() - 0.5);
      return { ...base, format, text: `${fmt(a)} × ${fmt(b)} = ?`, answer: { kind: "number", value: c }, choices };
    }
    default:
      return { ...base, format: "result", text: `${fmt(a)} × ${fmt(b)} = ?`, answer: { kind: "number", value: c } };
  }
}

function divTask(cat: MathCategory, c: number, a: number, format: MathFormat, difficulty: number, rng: Rng, fact: string, hints?: string[]): Omit<MathTask, "id"> {
  const q = c / a;
  const h = hints ?? divHints(c, a, q);
  const base = { category: cat, fact, op: { kind: "div" as const, a: c, b: a, c: q }, difficulty, hints: h, explanation: `${fmt(c)} : ${fmt(a)} = ${fmt(q)}, protože ${fmt(a)} × ${fmt(q)} = ${fmt(c)}.` };
  switch (format) {
    case "missing-a": // ? : a = q
      return { ...base, format, text: `? : ${fmt(a)} = ${fmt(q)}`, answer: { kind: "number", value: c }, hints: [`Které číslo vydělené ${fmt(a)} dá ${fmt(q)}? Vynásob ${fmt(a)} × ${fmt(q)}.`] };
    case "missing-b": // c : ? = q
      return { ...base, format, text: `${fmt(c)} : ? = ${fmt(q)}`, answer: { kind: "number", value: a }, hints: [`Kterým číslem vydělíš ${fmt(c)}, aby vyšlo ${fmt(q)}? Zkus ${fmt(q)} × ? = ${fmt(c)}.`] };
    case "truefalse": {
      const truth = rng() < 0.5;
      const shown = truth ? q : Math.max(1, q + pickOne(rng, [1, -1, 2, -2].filter((d) => q + d > 0)));
      return { ...base, format, text: `${fmt(c)} : ${fmt(a)} = ${fmt(shown)}`, answer: { kind: "bool", value: shown === q } };
    }
    case "choice": {
      const opts = new Set<number>([q]);
      for (const d of [1, -1, 2, -2, 10]) { if (opts.size >= 4) break; if (q + d > 0) opts.add(q + d); }
      return { ...base, format, text: `${fmt(c)} : ${fmt(a)} = ?`, answer: { kind: "number", value: q }, choices: [...opts].sort(() => rng() - 0.5) };
    }
    default:
      return { ...base, format: "result", text: `${fmt(c)} : ${fmt(a)} = ?`, answer: { kind: "number", value: q } };
  }
}

/** Formats each category supports (division has no "compare"). */
const MUL_FORMATS: MathFormat[] = ["result", "missing-a", "missing-b", "compare", "truefalse", "choice"];
const DIV_FORMATS: MathFormat[] = ["result", "missing-a", "missing-b", "truefalse", "choice"];

export interface CategoryDef {
  id: MathCategory;
  label: string;
  /** Uses table selection (1–10 or 11–20). */
  tables?: "small" | "big";
  formats: MathFormat[];
  /** One task; `table` is the table chosen for even coverage (when tables apply). */
  make: (s: MathSettings, rng: Rng, format: MathFormat, table?: number) => Omit<MathTask, "id">;
}

const ZEROS = (d: number) => (d === 1 ? 1 : d === 2 ? 2 : 3);

export const CATEGORIES: Record<Exclude<MathCategory, "mix">, CategoryDef> = {
  "mala-nasobilka": {
    id: "mala-nasobilka", label: "Malá násobilka", tables: "small", formats: MUL_FORMATS,
    make: (s, rng, f, t = int(rng, 1, 10)) => { const b = int(rng, 1, 10); return mulTask("mala-nasobilka", t, b, f, t <= 5 && b <= 5 ? 1 : 2, rng, `m${t}x${b}`); },
  },
  "velka-nasobilka": {
    id: "velka-nasobilka", label: "Velká násobilka", tables: "big", formats: MUL_FORMATS,
    make: (s, rng, f, t = int(rng, 11, 20)) => {
      const b = int(rng, 1, s.bigUpTo);
      const tens = Math.floor(t / 10) * 10, ones = t % 10;
      const hints = b === 1 ? undefined : [`Rozlož ${t} na ${tens} + ${ones}.`, `${tens} × ${b} = ${tens * b} a ${ones} × ${b} = ${ones * b}.`, `${tens * b} + ${ones * b} = ${fmt(t * b)}.`];
      return mulTask("velka-nasobilka", t, b, f, b > 10 ? 3 : 2, rng, `m${t}x${b}`, hints);
    },
  },
  "deleni-male": {
    id: "deleni-male", label: "Dělení (malá násobilka)", tables: "small", formats: DIV_FORMATS,
    make: (s, rng, f, t = int(rng, 1, 10)) => { const q = int(rng, 1, 10); return divTask("deleni-male", t * q, t, f, 2, rng, `d${t * q}:${t}`); },
  },
  "deleni-velke": {
    id: "deleni-velke", label: "Dělení (velká násobilka)", tables: "big", formats: DIV_FORMATS,
    make: (s, rng, f, t = int(rng, 11, 20)) => { const q = int(rng, 1, s.bigUpTo); return divTask("deleni-velke", t * q, t, f, 3, rng, `d${t * q}:${t}`); },
  },
  "nasobeni-nuly": {
    id: "nasobeni-nuly", label: "Násobení s nulami", formats: ["result", "missing-b", "truefalse", "choice", "compare"],
    make: (s, rng, f) => {
      const x = int(rng, 2, 9), y = int(rng, 2, 9), z = ZEROS(s.difficulty);
      const za = int(rng, 1, z), zb = z - za;
      const a = x * 10 ** za, b = y * 10 ** zb;
      const hints = [`Vynásob nejdřív bez nul: ${x} × ${y} = ${x * y}.`, `Spočítej nuly na konci obou čísel: ${za} + ${zb} = ${z}.`, `Připiš ${z} ${z === 1 ? "nulu" : "nuly"} za ${x * y}.`];
      return mulTask("nasobeni-nuly", a, b, f, s.difficulty, rng, `nasobeni-nuly@${s.difficulty}`, hints);
    },
  },
  "deleni-nuly": {
    id: "deleni-nuly", label: "Dělení s nulami", formats: ["result", "truefalse", "choice"],
    make: (s, rng, f) => {
      const d = int(rng, 2, 9), q = int(rng, 2, 9), z = ZEROS(s.difficulty);
      const zd = s.difficulty === 1 ? 0 : int(rng, 0, 1);
      const divisor = d * 10 ** zd, c = d * q * 10 ** z;
      const quotient = c / divisor;
      const hints = zd ? [`Stejný počet nul můžeš škrtnout u obou čísel.`, `Po škrtnutí: ${fmt(c / 10)} : ${d}.`, `${d} × ${fmt(quotient)} = ${fmt(c / 10)}.`] : [`Vyděl bez nul: ${d * q} : ${d} = ${q}.`, `Nuly z dělence připiš k výsledku.`];
      return divTask("deleni-nuly", c, divisor, f, s.difficulty, rng, `deleni-nuly@${s.difficulty}`, hints);
    },
  },
  "nasobeni-viceciferne": {
    id: "nasobeni-viceciferne", label: "Násobení víceciferných čísel", formats: ["result", "choice", "truefalse"],
    make: (s, rng, f) => {
      const a = s.difficulty === 1 ? int(rng, 12, 99) : s.difficulty === 2 ? int(rng, 102, 999) : int(rng, 12, 99);
      const b = s.difficulty === 3 ? int(rng, 11, 29) : int(rng, 2, 9);
      const hints = b < 10
        ? [`Rozlož ${a} podle řádů.`, String(a).split("").reverse().map((dg, i) => `${b} × ${Number(dg) * 10 ** i} = ${fmt(b * Number(dg) * 10 ** i)}`).reverse().join(", "), `Sečti dílčí výsledky.`]
        : [`Rozlož ${b} = ${Math.floor(b / 10) * 10} + ${b % 10}.`, `${a} × ${Math.floor(b / 10) * 10} = ${fmt(a * Math.floor(b / 10) * 10)} a ${a} × ${b % 10} = ${fmt(a * (b % 10))}.`, `Sečti: ${fmt(a * Math.floor(b / 10) * 10)} + ${fmt(a * (b % 10))}.`];
      return mulTask("nasobeni-viceciferne", a, b, f, s.difficulty, rng, `nasobeni-viceciferne@${s.difficulty}`, hints);
    },
  },
  "deleni-viceciferne": {
    id: "deleni-viceciferne", label: "Dělení víceciferných čísel", formats: ["result", "choice", "truefalse"],
    make: (s, rng, f) => {
      const d = int(rng, 2, 9);
      const q = s.difficulty === 1 ? int(rng, 11, 30) : s.difficulty === 2 ? int(rng, 31, 99) : int(rng, 101, 250);
      const c = d * q;
      const hints = [`Děl postupně od nejvyššího řádu.`, `Kolikrát se ${d} vejde do ${String(c).slice(0, String(c).length - 1)}?`, `Zkouška: ${d} × ${q} = ${fmt(c)}.`];
      return divTask("deleni-viceciferne", c, d, f, s.difficulty, rng, `deleni-viceciferne@${s.difficulty}`, hints);
    },
  },
  "deleni-zbytek": {
    id: "deleni-zbytek", label: "Dělení se zbytkem", tables: "small", formats: ["result"],
    make: (s, rng, _f, t = int(rng, 2, 10)) => {
      const b = Math.max(2, t), q = int(rng, 1, 10), r = int(rng, 1, b - 1), c = b * q + r;
      return {
        category: "deleni-zbytek", fact: `deleni-zbytek@${b <= 5 ? 1 : 2}`, op: { kind: "div", a: c, b, c: q, r }, format: "result",
        text: `${c} : ${b} = ? (zb. ?)`, answer: { kind: "remainder", q, r }, difficulty: b <= 5 ? 1 : 2,
        hints: [`Najdi největší násobek ${b}, který není větší než ${c}.`, `${b} × ${q} = ${b * q}.`, `Zbytek: ${c} − ${b * q} = ${r}.`],
        explanation: `${c} : ${b} = ${q}, zbytek ${r}, protože ${b} × ${q} + ${r} = ${c}.`,
      };
    },
  },
};

export const CATEGORY_LIST = Object.values(CATEGORIES);
export const categoryLabel = (c: MathCategory) => (c === "mix" ? "Kombinovaný mix" : CATEGORIES[c].label);

/** Default settings by grade (ADR-023). */
export function defaultSettings(grade: number): MathSettings {
  if (grade <= 2) return { categories: ["mala-nasobilka"], tables: [2, 5, 10], bigUpTo: 10, difficulty: 1, formats: ["choice"], count: 5 };
  if (grade === 3) return { categories: ["mala-nasobilka"], tables: [], bigUpTo: 10, difficulty: 1, formats: ["result"], count: 10 };
  return { categories: ["mala-nasobilka", "deleni-male"], tables: [], bigUpTo: 10, difficulty: 2, formats: ["result", "missing-b"], count: 10 };
}

const MIX: Exclude<MathCategory, "mix">[] = ["mala-nasobilka", "deleni-male", "nasobeni-nuly", "deleni-nuly", "nasobeni-viceciferne"];

/**
 * Generate a session. Tables are covered evenly (round robin over a shuffled list),
 * the same fact does not repeat within the last 3 tasks when the pool allows it,
 * and formats rotate. `onlyFacts` restricts to given table facts (problem tasks).
 */
export function generateSession(s: MathSettings, rng: Rng, opts: { onlyFacts?: string[]; startId?: number } = {}): MathTask[] {
  const cats = s.categories.flatMap((c) => (c === "mix" ? MIX : [c]));
  if (!cats.length) return [];
  const out: MathTask[] = [];
  const recent: string[] = [];
  let id = opts.startId ?? 0;
  const tableQueue: Record<string, number[]> = {};
  const nextTable = (kind: "small" | "big") => {
    const all = kind === "small" ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] : [11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
    const sel = s.tables.filter((t) => all.includes(t));
    const pool = sel.length ? sel : all;
    if (!tableQueue[kind]?.length) tableQueue[kind] = [...pool].sort(() => rng() - 0.5);
    return tableQueue[kind]!.shift()!;
  };
  if (opts.onlyFacts?.length) {
    const facts = [...opts.onlyFacts].sort(() => rng() - 0.5);
    for (let i = 0; out.length < s.count && i < s.count * 3; i++) {
      const t = taskForFact(facts[i % facts.length]!, s, rng);
      if (!t || (recent.includes(t.fact) && facts.length > 3)) continue;
      out.push({ ...t, id: `t${++id}` });
      recent.push(t.fact); if (recent.length > 3) recent.shift();
    }
    return out;
  }
  for (let i = 0; out.length < s.count && i < s.count * 10; i++) {
    const def = CATEGORIES[cats[out.length % cats.length]!];
    const formats = def.formats.filter((f) => s.formats.includes(f));
    const format = formats.length ? formats[out.length % formats.length]! : def.formats[0]!;
    const table = def.tables ? nextTable(def.tables) : undefined;
    const t = def.make(s, rng, format, table);
    if (recent.includes(t.fact) && i < s.count * 8) {
      if (table !== undefined) tableQueue[def.tables!]!.unshift(table); // keep the even coverage
      continue; // avoid immediate repeats
    }
    out.push({ ...t, id: `t${++id}` });
    recent.push(t.fact); if (recent.length > 3) recent.shift();
  }
  return out;
}

/** Rebuild a task for a tracked fact ("m7x8", "d56:7", "category@d"). */
export function taskForFact(fact: string, s: MathSettings, rng: Rng, format: MathFormat = "result"): Omit<MathTask, "id"> | null {
  let m = fact.match(/^m(\d+)x(\d+)$/);
  if (m) {
    const a = +m[1]!, b = +m[2]!;
    const cat: MathCategory = a > 10 || b > 10 ? "velka-nasobilka" : "mala-nasobilka";
    const big = Math.max(a, b), small = Math.min(a, b);
    const hints = cat === "velka-nasobilka" && small > 1 ? [`Rozlož ${big} na ${Math.floor(big / 10) * 10} + ${big % 10}.`, `${Math.floor(big / 10) * 10} × ${small} = ${Math.floor(big / 10) * 10 * small} a ${big % 10} × ${small} = ${(big % 10) * small}.`, `Sečti: ${fmt(a * b)}.`] : undefined;
    return mulTask(cat, a, b, format, 2, rng, fact, hints);
  }
  m = fact.match(/^d(\d+):(\d+)$/);
  if (m) { const c = +m[1]!, a = +m[2]!; return divTask(a > 10 ? "deleni-velke" : "deleni-male", c, a, format === "compare" ? "result" : format, 2, rng, fact); }
  m = fact.match(/^([a-z-]+)@(\d)$/);
  if (m && m[1]! in CATEGORIES) {
    const def = CATEGORIES[m[1] as Exclude<MathCategory, "mix">];
    return def.make({ ...s, difficulty: Math.min(3, Math.max(1, +m[2]!)) as 1 | 2 | 3 }, rng, def.formats.includes(format) ? format : def.formats[0]!);
  }
  return null;
}

/** A similar task of the same fact family (after a hint): neighbour factor, same table. */
export function similarTask(t: MathTask, s: MathSettings, rng: Rng): Omit<MathTask, "id"> {
  if (t.fact.startsWith("m")) {
    const { a, b } = t.op;
    const nb = b >= (a > 10 ? s.bigUpTo : 10) ? b - 1 : b + 1;
    return mulTask(t.category, a, nb, "result", t.difficulty, rng, `m${a}x${nb}`);
  }
  if (t.fact.startsWith("d") && !t.op.r) {
    const { b: a, c: q } = t.op;
    const nq = q >= 10 ? q - 1 : q + 1;
    return divTask(t.category, a * nq, a, "result", t.difficulty, rng, `d${a * nq}:${a}`);
  }
  return taskForFact(t.fact, s, rng)!;
}

export interface Given {
  number?: number | null;
  q?: number | null;
  r?: number | null;
  compare?: "<" | "=" | ">";
  bool?: boolean;
}

export function checkAnswer(t: MathTask, g: Given): boolean {
  const a = t.answer;
  switch (a.kind) {
    case "number": return g.number === a.value;
    case "remainder": return g.q === a.q && g.r === a.r;
    case "compare": return g.compare === a.value;
    case "bool": return g.bool === a.value;
  }
}

export function answerText(t: MathTask): string {
  const a = t.answer;
  switch (a.kind) {
    case "number": return fmt(a.value);
    case "remainder": return `${a.q} (zb. ${a.r})`;
    case "compare": return a.value;
    case "bool": return a.value ? "pravda" : "nepravda";
  }
}

export function givenText(t: MathTask, g: Given): string {
  switch (t.answer.kind) {
    case "number": return g.number == null ? "—" : fmt(g.number);
    case "remainder": return `${g.q ?? "—"} (zb. ${g.r ?? "—"})`;
    case "compare": return g.compare ?? "—";
    case "bool": return g.bool === undefined ? "—" : g.bool ? "pravda" : "nepravda";
  }
}
