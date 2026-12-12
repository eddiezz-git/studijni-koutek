import { z } from "zod";
import { LocalId, NonEmptyText, NumericString, SkillId } from "./primitives.js";

const ChoiceOption = z.object({
  id: LocalId,
  text: NonEmptyText,
});
export type ChoiceOption = z.infer<typeof ChoiceOption>;

const QuestionBase = z.object({
  id: LocalId,
  rev: z.number().int().min(1).default(1),
  prompt: NonEmptyText,
  explanation: z.string().optional(),
  hint: z.string().optional(),
  difficulty: z.number().int().min(1).max(5).optional(),
  /** Text read aloud instead of the prompt (e.g. without symbols). */
  speech: z.string().optional(),
  /** Primary skill of the question (topic.skills), ADR-019. */
  skillId: SkillId.optional(),
  /**
   * Stepped hints, revealed one by one: 1 direction, 2 principle, 3 concrete step.
   * The full solution is `explanation` (level 4). Legacy `hint` is the first step.
   */
  hints: z.array(NonEmptyText).max(3).optional(),
  /** Typical wrong answers with a targeted explanation (compared like the answer). */
  mistakes: z.array(z.object({ answer: NonEmptyText, feedback: NonEmptyText, skillId: SkillId.optional() })).max(8).optional(),
  /** This question is a similar example of another one (same principle, used to check understanding). */
  variantOf: LocalId.optional(),
  /** Short check of a basic skill, offered when the cause of an error is unclear. */
  diagnostic: z.boolean().optional(),
});

export const SingleChoiceQuestion = QuestionBase.extend({
  type: z.literal("single-choice"),
  options: z.array(ChoiceOption).min(2).max(8),
  answer: z.object({ correct: z.array(LocalId).length(1) }),
});

export const MultiChoiceQuestion = QuestionBase.extend({
  type: z.literal("multi-choice"),
  options: z.array(ChoiceOption).min(2).max(10),
  answer: z.object({ correct: z.array(LocalId).min(1) }),
});

export const TrueFalseQuestion = QuestionBase.extend({
  type: z.literal("true-false"),
  answer: z.object({ correct: z.boolean() }),
});

export const TextKnowledgeQuestion = QuestionBase.extend({
  type: z.literal("text-knowledge"),
  answer: z.object({
    accepted: z.array(NonEmptyText).min(1),
    ignoreCase: z.boolean().default(true),
    ignoreDiacritics: z.boolean().default(false),
  }),
});

export const TextSpellingQuestion = QuestionBase.extend({
  type: z.literal("text-spelling"),
  answer: z.object({
    accepted: z.array(NonEmptyText).min(1),
    checkPunctuation: z.boolean().default(true),
  }),
});

export const NumericFormat = z.enum(["any", "integer", "decimal", "fraction"]);
export type NumericFormat = z.infer<typeof NumericFormat>;

export const NumericQuestion = QuestionBase.extend({
  type: z.literal("numeric"),
  answer: z.object({
    value: NumericString,
    tolerance: NumericString.default("0"),
    allowFraction: z.boolean().default(true),
    requiredFormat: NumericFormat.default("any"),
  }),
});

export const QuantityQuestion = QuestionBase.extend({
  type: z.literal("quantity"),
  answer: z.object({
    value: NumericString,
    unit: NonEmptyText,
    /** Units the child may answer in; empty = any unit of the same dimension. */
    allowedUnits: z.array(NonEmptyText).default([]),
    tolerance: NumericString.default("0"),
  }),
});

export const OpenQuestion = QuestionBase.extend({
  type: z.literal("open"),
  answer: z.object({ sample: z.string().optional() }).default({}),
});

export const Question = z.discriminatedUnion("type", [
  SingleChoiceQuestion,
  MultiChoiceQuestion,
  TrueFalseQuestion,
  TextKnowledgeQuestion,
  TextSpellingQuestion,
  NumericQuestion,
  QuantityQuestion,
  OpenQuestion,
]);

export type Question = z.infer<typeof Question>;
export type QuestionType = Question["type"];
export type QuestionOf<T extends QuestionType> = Extract<Question, { type: T }>;

export const QUESTION_TYPES = [
  "single-choice",
  "multi-choice",
  "true-false",
  "text-knowledge",
  "text-spelling",
  "numeric",
  "quantity",
  "open",
] as const satisfies readonly QuestionType[];
