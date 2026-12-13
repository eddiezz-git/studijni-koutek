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

/** A word with its picture: letters, syllables, listening, vocabulary. */
export interface WordMat {
  key: string;
  /** The word in its language (term of the item). */
  word: string;
  lang: string;
  /** Czech name for a picture task (the term when Czech, otherwise the translation). */
  czech?: string;
  translation?: string;
  emoji?: string;
  accepted?: string[];
  syllables?: string[];
  skillId?: string;
}
export interface BlankMat { key: string; before: string; after: string; accepted: string[]; options?: string[]; explanation?: string; skillId?: string }
export interface SentenceMat { key: string; words: string[]; translation?: string; lang: string; skillId?: string }
export interface ErrorMat { key: string; text: string; wrong: string; correct: string; explanation?: string; skillId?: string }
export interface RiddleMat { key: string; clues: string[]; answer: string; accepted: string[]; skillId?: string }
export interface ImageMat { key: string; imageId: string; title: string; regions: { id: string; label: string; accepted?: string[]; x: number; y: number; w: number; h: number }[]; map?: boolean; skillId?: string }
export interface OpenMat { key: string; prompt: string; sample: string; explanation?: string; skillId?: string }

export interface Material {
  words: WordMat[];
  blanks: BlankMat[];
  sentences: SentenceMat[];
  errors: ErrorMat[];
  riddles: RiddleMat[];
  opens: OpenMat[];
  images: ImageMat[];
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

  const words: WordMat[] = items.map((i) => {
    const lang = i.lang ?? t.lang;
    const czech = lang === "cs" ? i.term : i.translation;
    return {
      key: `i:${i.id}`, word: i.term, lang,
      ...(czech ? { czech } : {}), ...(i.translation ? { translation: i.translation } : {}), ...(i.emoji ? { emoji: i.emoji } : {}),
      ...(i.accepted ? { accepted: i.accepted } : {}), ...(i.syllables ? { syllables: i.syllables } : {}), ...(i.skillId ? { skillId: i.skillId } : {}),
    };
  });
  // Older English topics: vocabulary from flashcards that say which side is English.
  for (const c of t.flashcards) {
    if (c.backLang !== "en" || words.some((w) => norm(w.word) === norm(c.back))) continue;
    words.push({ key: `c:${c.id}`, word: c.back, lang: "en", czech: c.front, translation: c.front, ...(c.skillId ? { skillId: c.skillId } : {}) });
  }
  const blanks: BlankMat[] = (t.fillInTheBlank ?? []).filter((b) => inGrade(b, grade)).map((b) => {
    const [before, after] = b.text.split("___") as [string, string];
    return { key: `b:${b.id}`, before, after, accepted: b.accepted, ...(b.options ? { options: b.options } : {}), ...(b.explanation ? { explanation: b.explanation } : {}), ...(b.skillId ? { skillId: b.skillId } : {}) };
  });
  const sentences: SentenceMat[] = (t.sentenceBuilding ?? []).filter((x) => inGrade(x, grade)).map((x) => ({ key: `w:${x.id}`, words: x.words, lang: x.lang, ...(x.translation ? { translation: x.translation } : {}), ...(x.skillId ? { skillId: x.skillId } : {}) }));
  const errors: ErrorMat[] = (t.errorDetection ?? []).filter((x) => inGrade(x, grade) && x.text.includes(x.wrong)).map((x) => ({ key: `e:${x.id}`, text: x.text, wrong: x.wrong, correct: x.correct, ...(x.explanation ? { explanation: x.explanation } : {}), ...(x.skillId ? { skillId: x.skillId } : {}) }));
  const riddles: RiddleMat[] = (t.riddles ?? []).filter((x) => inGrade(x, grade)).map((x) => ({ key: `r:${x.id}`, clues: x.clues, answer: x.answer, accepted: [x.answer, ...(x.accepted ?? [])], ...(x.skillId ? { skillId: x.skillId } : {}) }));
  const opens: OpenMat[] = t.questions.flatMap((q) =>
    q.type === "open" && q.answer.sample ? [{ key: `o:${q.id}`, prompt: q.prompt, sample: q.answer.sample, ...(q.explanation ? { explanation: q.explanation } : {}), ...(q.skillId ? { skillId: q.skillId } : {}) }] : [],
  );

  const seenLabel = (a: ImageMat["regions"]) => new Set(a.map((r) => norm(r.label))).size === a.length;
  const images: ImageMat[] = (t.imageActivities ?? []).filter((a) => inGrade(a, grade) && a.regions.length >= 2 && seenLabel(a.regions)).map((a) => ({
    key: `p:${a.id}`, imageId: a.imageId, title: a.title, regions: a.regions, ...(a.map ? { map: true } : {}), ...(a.skillId ? { skillId: a.skillId } : {}),
  }));

  return { pairs, simplePairs, picturePairs, statements: uniqueStatements, categories, sequences, words, blanks, sentences, errors, riddles, opens, images };
}
