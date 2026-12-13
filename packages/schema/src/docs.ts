import type { Flashcard, PackageTopic, Skill, StudyNote } from "./topic.js";
import type { Question } from "./question.js";
import type { StudyPackage } from "./package.js";
import { pickActivities, type ActivityData } from "./activities.js";

/**
 * Firestore document shapes shared by the app, admin CLI and MCP server.
 * Timestamps are typed as `unknown` here because each SDK has its own class.
 */

export type TopicStatus = "draft" | "approved" | "archived";

export interface TopicDoc extends ActivityData {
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
  /** Skills of the topic (ADR-019); missing in older topics. */
  skills?: Skill[];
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
  /** Math challenge prepared by the parent (ADR-023). */
  mathChallenge?: { categories: string[]; tables: number[]; count: number; mode: string; setAt: string; label: string };
  /** Animal guide chosen by the child (emoji) or "none" (ADR-021). */
  guide?: string;
  /** Short revision prepared by the parent; shown first on the child's home page. */
  focus?: StudentFocus;
  /** Parent allows the child to see all school grades (default off, ADR-017). */
  showGrades?: boolean;
  /** "Učení hrou" settings of the parent (ADR-028); missing = defaults of the grade. */
  learning?: LearningSettings;
}

export type LearningProfileId = "objevitel" | "badatel" | "student";
export type SubjectLevel = "basic" | "standard" | "advanced";
export type GameSwitch = "auto" | "on" | "off";

export interface LearningSettings {
  /** Profile chosen by the parent; missing = by grade. */
  profile?: LearningProfileId;
  /** Level per subject code (independent of the grade). */
  subjects?: Record<string, SubjectLevel>;
  /** Game length: short 3–5 min, normal, long. */
  length?: "short" | "normal" | "long";
  /** Number of tasks in one game; missing = by profile and length. */
  tasks?: number;
  readAloud?: boolean;
  sounds?: boolean;
  timed?: boolean;
  /** Per game: auto by profile, always allow with suitable content, always hide. */
  games?: Record<string, GameSwitch>;
}

export interface StudentFocus {
  topicId: string;
  /** "mistakes": repeat wrong questions, "learn": normal practice. */
  mode: "mistakes" | "learn";
  setAt: string;
  /** Grade (school doc id) the revision comes from; the child sees this one grade. */
  gradeId?: string;
  /** Skill the parent wants practised (ADR-022); the challenge takes its questions. */
  skillId?: string;
  /** Game the parent recommends as the challenge (ADR-028), e.g. "trideni". */
  gameId?: string;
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

export type AttemptMode = "learn" | "test" | "mistakes" | "game";
export type AnswerOutcome = "correct" | "incorrect" | "review";

export interface AttemptAnswer {
  questionId: string;
  rev: number;
  /** Question type, or "game" for a task of a game (ADR-028). */
  type: Question["type"] | "game";
  prompt: string;
  /** What the child answered, as shown to them. */
  response: string;
  /** Correct answer as text, for history after the question changes. */
  expected: string;
  outcome: AnswerOutcome;
  reason?: string;
  hintUsed?: boolean;
  /** Highest hint step shown: 0 none, 1–3 hints, 4 full solution (ADR-019). */
  hintLevel?: number;
  skillId?: string;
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
  /** Finished game (mode "game", ADR-028). */
  game?: GameRecord;
}

export interface GameRecord {
  /** Game id from the registry, e.g. "pexeso-znalosti". */
  id: string;
  /** Profile the game was played in. */
  profile: LearningProfileId;
  /** Difficulty 1–3. */
  level: number;
  /** How much a result tells about knowledge: strong recall, choice, weak 2-option, practice only. */
  evidence: "strong" | "medium" | "weak" | "practice";
  /** Moves or attempts beyond the minimum (pexeso turns, retries). */
  extraMoves?: number;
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

/** Compact evidence of one answer in a skill (ADR-019). */
export interface SkillEvent {
  /** Question id within the topic, prefixed with the topic id ("topicId/q3"). */
  q: string;
  /** Local day YYYY-MM-DD. */
  d: string;
  /** Outcome: c correct, x wrong. */
  o: "c" | "x";
  /** Highest hint step 0–4. */
  h: number;
  /** Question difficulty 1–5. */
  k?: number;
}

/**
 * Mastery of one skill for one child: families/{f}/students/{s}/skills/{skillId}.
 * Written by the child once per finished quiz; history is the last events only.
 */
export interface SkillDoc {
  skillId: string;
  title: string;
  subject: string;
  topicIds: string[];
  /** Last answers, oldest first (at most SKILL_EVENTS_MAX). */
  events: SkillEvent[];
  /** Totals over the whole history (events are trimmed). */
  totals: { answers: number; correct: number; independent: number; hints: number };
  /** Current level 0–4 and the highest ever reached (plants never shrink). */
  level: number;
  peak: number;
  updatedAt: string;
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
    ...(topic.skills.length ? { skills: topic.skills } : {}),
    notes: topic.notes,
    flashcards: topic.flashcards,
    questions: topic.questions,
    ...pickActivities(topic),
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
  // Learning metadata (skill, hints, mistakes, variants) does not change what the question asks,
  // so adding it later keeps the revision and the child's history (ADR-019).
  const strip = (x: Question) => {
    const { rev: _r, skillId: _s, hints: _h, hint: _h1, mistakes: _m, variantOf: _v, diagnostic: _d, difficulty: _k, explanation: _e, ...rest } = x;
    return JSON.stringify(rest);
  };
  return next.map((q) => {
    const before = old.get(q.id);
    if (!before) return { ...q, rev: Math.max(q.rev ?? 1, 1) };
    return strip(before) === strip(q) ? { ...q, rev: before.rev } : { ...q, rev: before.rev + 1 };
  });
}
