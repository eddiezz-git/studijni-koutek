// Skills across the family's topics (ADR-026): catalog, de-duplication, automatic proposals.
import { ACTIVITY_KEYS } from "@sk/schema";
import type { PackageTopic, Question, Skill } from "@sk/schema";
import type { Topic } from "../../data/repo";

export interface CatalogSkill extends Skill { subject: string; topicId: string }

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export const slug = (s: string) => norm(s).replace(/ /g, "-").slice(0, 50).replace(/-+$/, "");

export function skillCatalog(topics: Topic[]): CatalogSkill[] {
  const out = new Map<string, CatalogSkill>();
  for (const t of topics) for (const k of t.skills ?? []) if (!out.has(k.id)) out.set(k.id, { ...k, subject: t.subject, topicId: t.id });
  return [...out.values()];
}

/**
 * Re-use existing skill ids: a new skill with the same normalized title in the same
 * subject gets the existing id (questions, notes, cards and prerequisites follow).
 */
export function dedupeSkills(t: PackageTopic, catalog: CatalogSkill[]): { topic: PackageTopic; remapped: { from: string; to: string; title: string }[] } {
  const remap = new Map<string, string>();
  const remapped: { from: string; to: string; title: string }[] = [];
  for (const k of t.skills) {
    if (catalog.some((c) => c.id === k.id)) continue;
    const same = catalog.find((c) => c.subject === t.subject && norm(c.title) === norm(k.title));
    if (same) { remap.set(k.id, same.id); remapped.push({ from: k.id, to: same.id, title: k.title }); }
  }
  if (!remap.size) return { topic: t, remapped };
  const m = (id?: string) => (id && remap.has(id) ? remap.get(id)! : id);
  const skills: Skill[] = [];
  for (const k of t.skills) {
    const id = m(k.id)!;
    if (skills.some((x) => x.id === id)) continue;
    skills.push({ ...k, id, prerequisites: k.prerequisites.map((p) => m(p)!) });
  }
  return {
    topic: {
      ...t, skills,
      questions: t.questions.map((q) => ({ ...q, ...(q.skillId ? { skillId: m(q.skillId) } : {}), ...(q.mistakes ? { mistakes: q.mistakes.map((x) => ({ ...x, ...(x.skillId ? { skillId: m(x.skillId) } : {}) })) } : {}) })) as Question[],
      notes: t.notes.map((n) => (n.skillId ? { ...n, skillId: m(n.skillId) } : n)),
      flashcards: t.flashcards.map((c) => (c.skillId ? { ...c, skillId: m(c.skillId) } : c)),
      // Game data (ADR-028) follows the remapped skills too.
      ...Object.fromEntries(
        ACTIVITY_KEYS.filter((k) => t[k]).map((k) => [k, (t[k] as { skillId?: string }[]).map((x) => (x.skillId ? { ...x, skillId: m(x.skillId) } : x))]),
      ),
    },
    remapped,
  };
}

export interface Proposal { skills: Skill[]; assign: Record<string, string>; reason: string }

const MATH: Record<string, string> = {
  "mat-mala-nasobilka": "Malá násobilka", "mat-pisemne-scitani": "Písemné sčítání", "mat-pisemne-odcitani": "Písemné odčítání",
  "mat-zkouska-spravnosti": "Zkouška správnosti", "mat-pocitani-se-zavorkami": "Počítání se závorkami", "mat-nasobeni-s-nulami": "Násobení s nulami",
  "mat-deleni-s-nulami": "Dělení s nulami", "mat-nasobeni-viceciferne": "Násobení víceciferných čísel", "mat-deleni": "Dělení",
};
const MATH_PRE: Record<string, string[]> = { "mat-nasobeni-s-nulami": ["mat-mala-nasobilka"], "mat-deleni-s-nulami": ["mat-mala-nasobilka"], "mat-deleni": ["mat-mala-nasobilka"], "mat-pocitani-se-zavorkami": ["mat-mala-nasobilka"], "mat-zkouska-spravnosti": ["mat-pisemne-odcitani"], "mat-nasobeni-viceciferne": ["mat-mala-nasobilka"] };

/** Math skill of a question from its prompt; null when the rule is not sure. */
export function mathSkillOf(prompt: string): string | null {
  const p = prompt.replace(/ /g, " ");
  if (/zkou[sš]k/i.test(p)) return "mat-zkouska-spravnosti";
  if (/\(.+\)/.test(p) && /[×·:+−-]/.test(p)) return "mat-pocitani-se-zavorkami";
  const nums = (p.match(/\d[\d ]*/g) ?? []).map((x) => +x.replace(/ /g, ""));
  if (/[×·]/.test(p)) {
    if (nums.length >= 2 && nums.slice(0, 2).every((n) => n >= 1 && n <= 10)) return "mat-mala-nasobilka";
    if (nums.slice(0, 2).some((n) => n >= 10 && n % 10 === 0)) return "mat-nasobeni-s-nulami";
    return "mat-nasobeni-viceciferne";
  }
  if (/ : /.test(p)) return nums.length >= 2 && nums[0]! % 10 === 0 && nums[0]! >= 100 ? "mat-deleni-s-nulami" : "mat-deleni";
  if (/\+/.test(p) && /písemn|sečti/i.test(p)) return "mat-pisemne-scitani";
  if (/[−-]/.test(p) && /písemn|odečti/i.test(p)) return "mat-pisemne-odcitani";
  return null;
}

/** Automatic proposal for an existing topic when existing rules can decide reliably. */
export function proposeSkills(t: Topic): Proposal | null {
  const qs = t.questions;
  if (!qs.length) return null;
  if (t.subject === "matematika") {
    const assign: Record<string, string> = {};
    for (const q of qs) { const s = mathSkillOf(q.prompt); if (s) assign[q.id] = s; }
    if (Object.keys(assign).length < qs.length * 0.6) return null;
    const ids = [...new Set(Object.values(assign))];
    return { skills: ids.map((id) => ({ id, title: MATH[id]!, prerequisites: (MATH_PRE[id] ?? []).filter((p) => ids.includes(p)) })), assign, reason: "Podle tvaru příkladů (×, :, závorky, písemné operace)." };
  }
  if (t.lang === "en" || t.subject === "anglicky-jazyk" || t.subject === "anglictina") {
    const base = `ang-${slug(t.title.replace(/[^\p{L}\p{N} ]/gu, ""))}`.slice(0, 44).replace(/-+$/, "");
    const ids = { vyznam: `${base}-vyznam`, preklad: `${base}-preklad`, psani: `${base}-psani` };
    const assign: Record<string, string> = {};
    for (const q of qs) {
      if (q.type.startsWith("text")) assign[q.id] = ids.psani;
      else if (q.speech || q.prompt.startsWith("👂")) assign[q.id] = ids.vyznam;
      else assign[q.id] = ids.preklad;
    }
    const used = new Set(Object.values(assign));
    const all: Skill[] = [
      { id: ids.vyznam, title: `${t.title.replace(/^\p{Extended_Pictographic}\S*\s*/u, "")}: poznám význam`, prerequisites: [] },
      { id: ids.preklad, title: `${t.title.replace(/^\p{Extended_Pictographic}\S*\s*/u, "")}: řeknu anglicky`, prerequisites: [ids.vyznam] },
      { id: ids.psani, title: `${t.title.replace(/^\p{Extended_Pictographic}\S*\s*/u, "")}: napíšu slovíčko`, prerequisites: [ids.preklad] },
    ];
    const skills = all.filter((k) => used.has(k.id)).map((k) => ({ ...k, prerequisites: k.prerequisites.filter((p) => used.has(p)) }));
    return { skills, assign, reason: "Podle typu otázky: poslech → význam, výběr → překlad, psaní → psaní." };
  }
  return null;
}

/** Prompt for Claude to add skills to an exported topic without changing anything else. */
export function backfillPrompt(catalog: CatalogSkill[]): string {
  const known = catalog.length ? `\nUž existující dovednosti v rodině (pokud jde o stejnou dovednost, použij přesně toto id):\n${catalog.map((c) => `- ${c.id} – ${c.title} (${c.subject})`).join("\n")}\n` : "";
  return `Doplň do přiloženého balíčku Studijního koutku (rsp.package v1) dovednosti.

Pravidla:
1. Nic neměň v id, zadání, možnostech ani odpovědích otázek, výpisků a kartiček. Neměň externalKey.
2. Přidej "skills": 3–8 dílčích dovedností tématu. Id je stabilní: zkratka předmětu + název bez diakritiky s pomlčkami (mat-nasobeni-s-nulami, pri-lesni-patra, ang-...). "prerequisites" = id dovedností, na které navazuje.
3. Každé otázce přidej "skillId" a "difficulty" 1–5. Výpiskům a kartičkám přidej "skillId", pokud jasně patří k jedné dovednosti.
4. Volitelně přidej "hints" (max. 3 kroky) a "mistakes" (typická chybná odpověď + krátká rada).
${known}
Výstup: jen platný JSON celého balíčku.`;
}

/** The topic as a package for the round trip (ids, revisions-relevant content and exam date kept). */
export function exportPackage(pt: PackageTopic): string {
  return JSON.stringify({ schema: "rsp.package", schemaVersion: 1, generatedAt: new Date().toISOString(), generator: { tool: "studijni-koutek", promptId: "backfill-v1" }, topics: [pt] }, null, 2);
}

/** Same questions (ids and prompts) → safe to apply as metadata update. */
export function sameQuestions(a: Question[], b: Question[]): boolean {
  if (a.length !== b.length) return false;
  const m = new Map(a.map((q) => [q.id, q.prompt]));
  return b.every((q) => m.get(q.id) === q.prompt);
}
