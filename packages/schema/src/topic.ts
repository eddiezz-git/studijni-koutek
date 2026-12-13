import { z } from "zod";
import {
  ExternalKey,
  IsoDate,
  LanguageCode,
  LocalId,
  NonEmptyText,
  StudentPseudonym,
  SkillId,
} from "./primitives.js";
import { Question } from "./question.js";
import { ActivityFields } from "./activities.js";

export const StudyNote = z.object({
  id: LocalId,
  text: NonEmptyText,
  /** True when the information is not in the supplied source material. */
  extension: z.boolean().default(false),
  skillId: SkillId.optional(),
});

export const Flashcard = z.object({
  id: LocalId,
  front: NonEmptyText,
  back: NonEmptyText,
  /** Language of the back side, for vocabulary cards read aloud. */
  backLang: LanguageCode.optional(),
  skillId: SkillId.optional(),
});

/** A skill tracked on its own (ADR-019). Ids are stable across topics and imports. */
export const Skill = z.object({
  id: SkillId,
  title: NonEmptyText,
  description: z.string().optional(),
  /** Skills this one builds on (may live in other topics). */
  prerequisites: z.array(SkillId).max(8).default([]),
});

export const ExamRef = z.object({
  date: IsoDate.optional(),
  edookitId: z.string().regex(/^\d+$/).nullable().default(null),
});

export const PackageTopic = z.object({
  externalKey: ExternalKey,
  student: StudentPseudonym.optional(),
  grade: z.number().int().min(1).max(13),
  subject: z.string().regex(/^[a-z0-9-]{2,40}$/, "Předmět jako krátký kód, např. matematika"),
  title: NonEmptyText,
  description: z.string().optional(),
  lang: LanguageCode.default("cs"),
  difficulty: z.number().int().min(1).max(5).default(2),
  examRef: ExamRef.optional(),
  sources: z.array(z.string()).default([]),
  skills: z.array(Skill).max(40).default([]),
  notes: z.array(StudyNote).default([]),
  flashcards: z.array(Flashcard).default([]),
  questions: z.array(Question).default([]),
  // Optional structured data for games (ADR-028).
  ...ActivityFields,
});

export type Skill = z.infer<typeof Skill>;
export type StudyNote = z.infer<typeof StudyNote>;
export type Flashcard = z.infer<typeof Flashcard>;
export type PackageTopic = z.infer<typeof PackageTopic>;
