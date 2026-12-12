import type { Flashcard, PackageTopic, StudyNote } from "./topic.js";
import type { Question } from "./question.js";
import type { StudyPackage } from "./package.js";

/**
 * Firestore document shapes shared by the app, admin CLI and MCP server.
 * Timestamps are typed as `unknown` here because each SDK has its own class.
 */

export type TopicStatus = "draft" | "approved" | "archived";

export interface TopicDoc {
  externalKey: string;
  title: string;
  subject: string;
  grade: number;
  lang: string;
  difficulty: number;
  description?: string;
  status: TopicStatus;
  studentIds: string[];
  contentVersion: number;
  examRef?: { date?: string; edookitId: string | null };
  sources: string[];
  notes: StudyNote[];
  flashcards: Flashcard[];
  questions: Question[];
  origin: { kind: "import" | "manual" | "mcp"; tool?: string; promptId?: string; importedAt?: string };
  updatedAt?: unknown;
  approvedAt?: unknown;
}

export type RewardMode = "percent" | "per-correct";

export interface StudentDoc {
  displayName: string;
  grade: number;
  rewardMode: RewardMode;
  quiz: { min: number; max: number };
  avatar?: string;
  theme?: string;
  /** Short revision prepared by the parent; shown first on the child's home page. */
  focus?: StudentFocus;
  /** Parent allows the child to see all school grades (default off, ADR-017). */
  showGrades?: boolean;
}

export interface StudentFocus {
  topicId: string;
  /** "mistakes": repeat wrong questions, "learn": normal practice. */
  mode: "mistakes" | "learn";
  setAt: string;
  /** Grade (school doc id) the revision comes from; the child sees this one grade. */
  gradeId?: string;
}

/** Daily star: families/{f}/students/{s}/daily/{YYYY-MM-DD}, created once by the child. */
export interface DailyDoc {
  date: string;
  topicId: string;
  attemptId: string;
  at: unknown;
}

/** Animal in the child's forest collection: families/{f}/students/{s}/collection/{slot}. */
export interface CollectionDoc {
  slot: number;
  animal: string;
  at: unknown;
}

export type AttemptMode = "learn" | "test" | "mistakes";
export type AnswerOutcome = "correct" | "incorrect" | "review";

export interface AttemptAnswer {
  questionId: string;
  rev: number;
  type: Question["type"];
  prompt: string;
  /** What the child answered, as shown to them. */
  response: string;
  /** Correct answer as text, for history after the question changes. */
  expected: string;
  outcome: AnswerOutcome;
  reason?: string;
  hintUsed?: boolean;
  /** Open answer the child compared with the sample and graded itself. */
  selfGraded?: boolean;
}

export interface AttemptDoc {
  id: string;
  studentId: string;
  topicId: string;
  contentVersion: number;
  mode: AttemptMode;
  startedAt: unknown;
  finishedAt: unknown;
  answers: AttemptAnswer[];
  score: { correct: number; total: number };
  stars?: number;
  durationMs?: number;
  hintsUsed?: number;
  deviceId?: string;
  appVersion?: string;
}

export interface QuestionProgress {
  seen: number;
  wrong: number;
  lastSeenAt?: string;
  lastWasWrong?: boolean;
}

export interface ProgressDoc {
  studentId: string;
  questions: Record<string, QuestionProgress>;
  lastQuizIds: string[];
  cards: Record<string, { box: number; lastReviewedAt?: string }>;
  bestPercent?: number;
  attempts?: number;
  updatedAt?: string;
}

/** Technical sign-in e-mail of a child account; never receives mail. */
export function studentEmail(familyId: string, studentId: string): string {
  return `${studentId}--${familyId}@deti.studijni-koutek.invalid`;
}

/** Map a validated package topic to a new Firestore topic document (always a draft). */
export function packageTopicToDoc(
  topic: PackageTopic,
  pkg: Pick<StudyPackage, "generator">,
  studentIds: string[],
  importedAt: string,
): TopicDoc {
  return {
    externalKey: topic.externalKey,
    title: topic.title,
    subject: topic.subject,
    grade: topic.grade,
    lang: topic.lang,
    difficulty: topic.difficulty,
    ...(topic.description ? { description: topic.description } : {}),
    status: "draft",
    studentIds,
    contentVersion: 1,
    ...(topic.examRef ? { examRef: topic.examRef } : {}),
    sources: topic.sources,
    notes: topic.notes,
    flashcards: topic.flashcards,
    questions: topic.questions,
    origin: {
      kind: "import",
      ...(pkg.generator?.tool ? { tool: pkg.generator.tool } : {}),
      ...(pkg.generator?.promptId ? { promptId: pkg.generator.promptId } : {}),
      importedAt,
    },
  };
}

/** Questions whose content changed get a new `rev`, so history stays correct (ADR-005). */
export function bumpRevisions(previous: Question[], next: Question[]): Question[] {
  const old = new Map(previous.map((q) => [q.id, q]));
  const strip = (x: Question) => JSON.stringify({ ...x, rev: 0 });
  return next.map((q) => {
    const before = old.get(q.id);
    if (!before) return { ...q, rev: Math.max(q.rev ?? 1, 1) };
    return strip(before) === strip(q) ? { ...q, rev: before.rev } : { ...q, rev: before.rev + 1 };
  });
}
