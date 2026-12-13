// Game material derived from one topic (ADR-028): structured activity data when
// the topic has it, otherwise flashcards and questions of older imports.
// Everything ambiguous is left out, so a game never has two right answers.
import type { TopicDoc } from "@sk/schema";

export type GameTopic = Pick<TopicDoc, "subject" | "grade" | "lang" | "difficulty" | "flashcards" | "questions" | "notes"> &
  Partial<Pick<TopicDoc, "skills" | "learningItems" | "categories" | "sequences" | "statements" | "riddles" | "fillInTheBlank" | "sentenceBuilding" | "errorDetection" | "imageActivities">> & { id: string; title: string };

export interface PairMat {
  /** Stable key within the topic ("i:cow", "c:f3"). */
  key: string;
  a: string;
  b: string;
  emoji?: string;
  aLang?: string;
  bLang?: string;
  skillId?: string;
  difficulty?: number;
}

export interface StatementMat { key: string; text: string; correct: boolean; correction?: string; explanation?: string; skillId?: string }
export interface SortItem { key: string; text: string; emoji?: string; skillId?: string }
export interface CategoryMat { id: string; title: string; emoji?: string; skillId?: string; items: SortItem[] }
export interface SequenceMat { key: string; title: string; prompt?: string; items: string[]; emojis?: string[]; skillId?: string }

export interface Material {
  /** All unambiguous pairs (term ↔ counterpart). */
  pairs: PairMat[];
  /** Pairs short enough for a beginning reader, or with a picture. */
  simplePairs: PairMat[];
  /** Pairs with a picture (emoji). */
  picturePairs: PairMat[];
  statements: StatementMat[];
  categories: CategoryMat[];
  sequences: SequenceMat[];
}

export const norm = (s: string) => s.trim().toLowerCase().normalize("NFC").replace(/\s+/g, " ");

const inGrade = (x: { minGrade?: number; maxGrade?: number }, grade: number) =>
  (x.minGrade === undefined || x.minGrade <= grade) && (x.maxGrade === undefined || x.maxGrade >= grade);

/** Drop pairs whose either side repeats: such a pair could be matched two ways. */
function unambiguous(pairs: PairMat[]): PairMat[] {
  const count = (side: "a" | "b") => {
    const m = new Map<string, number>();
    for (const p of pairs) m.set(norm(p[side]), (m.get(norm(p[side])) ?? 0) + 1);
    return m;
  };
  const ca = count("a");
  const cb = count("b");
  return pairs.filter((p) => ca.get(norm(p.a)) === 1 && cb.get(norm(p.b)) === 1 && norm(p.a) !== norm(p.b));
}

/** Material for a child of this grade (items outside the grade range are left out). */
export function materialOf(t: GameTopic, grade: number): Material {
  const items = (t.learningItems ?? []).filter((i) => inGrade(i, grade));
  const fromItems: PairMat[] = items
    .filter((i) => i.translation)
    .map((i) => ({
      key: `i:${i.id}`,
      a: i.term,
      b: i.translation!,
      ...(i.emoji ? { emoji: i.emoji } : {}),
      aLang: i.lang ?? t.lang,
      bLang: "cs",
      ...(i.skillId ? { skillId: i.skillId } : {}),
      ...(i.difficulty ? { difficulty: i.difficulty } : {}),
    }));
  const itemTerms = new Set(fromItems.map((p) => norm(p.a)));
  const fromCards: PairMat[] = t.flashcards
    .filter((c) => !itemTerms.has(norm(c.front)))
    .map((c) => ({ key: `c:${c.id}`, a: c.front, b: c.back, ...(c.backLang ? { bLang: c.backLang } : {}), ...(c.skillId ? { skillId: c.skillId } : {}) }));
  const pairs = unambiguous([...fromItems, ...fromCards]);
  const short = (s: string) => s.length <= 16;
  const simplePairs = pairs.filter((p) => p.emoji || (short(p.a) && short(p.b)));
  const picturePairs = pairs.filter((p) => p.emoji);

  const statements: StatementMat[] = [
    ...(t.statements ?? []).filter((s) => inGrade(s, grade)).map((s) => ({
      key: `s:${s.id}`, text: s.text, correct: s.correct,
      ...(s.correction ? { correction: s.correction } : {}), ...(s.explanation ? { explanation: s.explanation } : {}), ...(s.skillId ? { skillId: s.skillId } : {}),
    })),
    ...t.questions.flatMap((q) =>
      q.type === "true-false"
        ? [{ key: `q:${q.id}`, text: q.prompt, correct: q.answer.correct, ...(q.explanation ? { explanation: q.explanation } : {}), ...(q.skillId ? { skillId: q.skillId } : {}) }]
        : [],
    ),
  ];
  // A false statement is used only with the correct information to show after the answer.
  const seenText = new Set<string>();
  const uniqueStatements = statements
    .filter((s) => s.correct || s.correction || s.explanation)
    .filter((s) => (seenText.has(norm(s.text)) ? false : (seenText.add(norm(s.text)), true)));

  // Sorting: an item in exactly one category; categories with at least two items.
  const cats = t.categories ?? [];
  const categories: CategoryMat[] = cats
    .map((c) => ({
      id: c.id,
      title: c.title,
      ...(c.emoji ? { emoji: c.emoji } : {}),
      ...(c.skillId ? { skillId: c.skillId } : {}),
      items: items
        .filter((i) => i.categoryIds.length === 1 && i.categoryIds[0] === c.id)
        .map((i) => ({ key: `i:${i.id}`, text: i.term, ...(i.emoji ? { emoji: i.emoji } : {}), ...((i.skillId ?? c.skillId) ? { skillId: i.skillId ?? c.skillId } : {}) })),
    }))
    .filter((c) => c.items.length >= 2);

  const sequences: SequenceMat[] = (t.sequences ?? []).filter((s) => inGrade(s, grade)).map((s) => ({
    key: `q:${s.id}`, title: s.title, items: s.items,
    ...(s.prompt ? { prompt: s.prompt } : {}), ...(s.emojis ? { emojis: s.emojis } : {}), ...(s.skillId ? { skillId: s.skillId } : {}),
  }));

  return { pairs, simplePairs, picturePairs, statements: uniqueStatements, categories, sequences };
}
