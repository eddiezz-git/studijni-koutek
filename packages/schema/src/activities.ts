import { z } from "zod";
import { LanguageCode, LocalId, NonEmptyText, SkillId } from "./primitives.js";

// Optional structured learning data for "Učení hrou" (ADR-028). All of it is
// optional: games are built from what a topic has, older topics keep working
// with their flashcards and questions.

const Grade = z.number().int().min(1).max(13);

/** A word, term or fact with its counterpart: the basis of pairs, pexeso, listening and spelling games. */
export const LearningItem = z.object({
  id: LocalId,
  /** The thing to learn: English word, term, letter, number… */
  term: NonEmptyText,
  /** Counterpart: Czech translation, definition, fruit of a tree, result… */
  translation: NonEmptyText.optional(),
  /** Language of the term (for reading aloud and spelling). */
  lang: LanguageCode.optional(),
  /** Picture as one emoji (works offline, no upload). */
  emoji: z.string().min(1).max(16).optional(),
  /** Picture uploaded by the parent (families/{f}/images/{imageId}). */
  imageId: LocalId.optional(),
  categoryIds: z.array(LocalId).max(6).default([]),
  skillId: SkillId.optional(),
  difficulty: z.number().int().min(1).max(5).optional(),
  minGrade: Grade.optional(),
  maxGrade: Grade.optional(),
  /** Example sentence with the term, and its translation. */
  example: z.string().optional(),
  exampleTranslation: z.string().optional(),
  /** Other accepted written forms of the term. */
  accepted: z.array(NonEmptyText).max(6).optional(),
  /** Verified syllables of the term, e.g. ["ko", "čka"] (only when the division is certain). */
  syllables: z.array(NonEmptyText).min(2).max(6).optional(),
});

export const Category = z.object({
  id: LocalId,
  title: NonEmptyText,
  emoji: z.string().max(16).optional(),
  skillId: SkillId.optional(),
});

/** Items in the correct order (forest layers, life cycle, steps of a calculation). */
export const Sequence = z.object({
  id: LocalId,
  title: NonEmptyText,
  prompt: z.string().optional(),
  items: z.array(NonEmptyText).min(3).max(10),
  /** Optional emoji for each item (same order), for younger children. */
  emojis: z.array(z.string().max(16)).max(10).optional(),
  skillId: SkillId.optional(),
  minGrade: Grade.optional(),
  maxGrade: Grade.optional(),
});

/** True or false statement; a false one carries the correct information. */
export const Statement = z.object({
  id: LocalId,
  text: NonEmptyText,
  correct: z.boolean(),
  /** Correct information for a false statement. */
  correction: z.string().optional(),
  explanation: z.string().optional(),
  skillId: SkillId.optional(),
  minGrade: Grade.optional(),
});

/** Detective task: clues revealed one by one lead to one answer. */
export const Riddle = z.object({
  id: LocalId,
  clues: z.array(NonEmptyText).min(2).max(6),
  answer: NonEmptyText,
  accepted: z.array(NonEmptyText).max(6).optional(),
  skillId: SkillId.optional(),
  minGrade: Grade.optional(),
});

/** Sentence with one gap "___" for recalling a fact or a spelling. */
export const Blank = z.object({
  id: LocalId,
  text: NonEmptyText.refine((t) => t.split("___").length === 2, "Text musí obsahovat právě jednu mezeru ___"),
  accepted: z.array(NonEmptyText).min(1).max(6),
  /** Choices for a younger child or a spelling task (i/y). */
  options: z.array(NonEmptyText).min(2).max(6).optional(),
  explanation: z.string().optional(),
  skillId: SkillId.optional(),
  minGrade: Grade.optional(),
});

/** Words of a sentence in the correct order. */
export const SentenceBuild = z.object({
  id: LocalId,
  words: z.array(NonEmptyText).min(2).max(14),
  translation: z.string().optional(),
  lang: LanguageCode.default("en"),
  skillId: SkillId.optional(),
  minGrade: Grade.optional(),
});

/** Text with one mistake to find and correct. */
export const ErrorDetection = z.object({
  id: LocalId,
  text: NonEmptyText,
  /** The wrong part exactly as in the text. */
  wrong: NonEmptyText,
  correct: NonEmptyText,
  explanation: z.string().optional(),
  skillId: SkillId.optional(),
  minGrade: Grade.optional(),
});

/** Region of a picture, coordinates relative to the picture (0–1). */
export const ImageRegion = z.object({
  id: LocalId,
  label: NonEmptyText,
  accepted: z.array(NonEmptyText).max(6).optional(),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  w: z.number().min(0.01).max(1),
  h: z.number().min(0.01).max(1),
});

export const ImageActivity = z.object({
  id: LocalId,
  title: NonEmptyText,
  imageId: LocalId,
  regions: z.array(ImageRegion).min(2).max(20),
  /** Blind map: labels are hidden on the picture. */
  map: z.boolean().optional(),
  skillId: SkillId.optional(),
  minGrade: Grade.optional(),
});

export const ACTIVITY_KEYS = [
  "learningItems",
  "categories",
  "sequences",
  "statements",
  "riddles",
  "fillInTheBlank",
  "sentenceBuilding",
  "errorDetection",
  "imageActivities",
] as const;
export type ActivityKey = (typeof ACTIVITY_KEYS)[number];

export const ActivityFields = {
  learningItems: z.array(LearningItem).max(200).optional(),
  categories: z.array(Category).max(30).optional(),
  sequences: z.array(Sequence).max(30).optional(),
  statements: z.array(Statement).max(100).optional(),
  riddles: z.array(Riddle).max(50).optional(),
  fillInTheBlank: z.array(Blank).max(100).optional(),
  sentenceBuilding: z.array(SentenceBuild).max(60).optional(),
  errorDetection: z.array(ErrorDetection).max(60).optional(),
  imageActivities: z.array(ImageActivity).max(20).optional(),
};

export type LearningItem = z.infer<typeof LearningItem>;
export type Category = z.infer<typeof Category>;
export type Sequence = z.infer<typeof Sequence>;
export type Statement = z.infer<typeof Statement>;
export type Riddle = z.infer<typeof Riddle>;
export type Blank = z.infer<typeof Blank>;
export type SentenceBuild = z.infer<typeof SentenceBuild>;
export type ErrorDetection = z.infer<typeof ErrorDetection>;
export type ImageRegion = z.infer<typeof ImageRegion>;
export type ImageActivity = z.infer<typeof ImageActivity>;

export interface ActivityData {
  learningItems?: LearningItem[];
  categories?: Category[];
  sequences?: Sequence[];
  statements?: Statement[];
  riddles?: Riddle[];
  fillInTheBlank?: Blank[];
  sentenceBuilding?: SentenceBuild[];
  errorDetection?: ErrorDetection[];
  imageActivities?: ImageActivity[];
}

/** Only the activity fields that have content (keeps Firestore documents small). */
export function pickActivities(src: ActivityData): ActivityData {
  const out: Record<string, unknown> = {};
  for (const k of ACTIVITY_KEYS) {
    const v = src[k];
    if (Array.isArray(v) && v.length) out[k] = v;
  }
  return out as ActivityData;
}
