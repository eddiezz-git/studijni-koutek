// Learning profiles for "Učení hrou" (ADR-028). Logic depends on the grade,
// the parent's settings and the subject level, never on a child's name.
import type { LearningProfileId, LearningSettings, SubjectLevel } from "@sk/schema";

export type { LearningProfileId, LearningSettings, SubjectLevel };

export interface ProfileDef {
  id: LearningProfileId;
  title: string;
  grades: string;
  icon: string;
  /** Guide animal of the games. */
  guide: string;
  /** Default number of tasks and the allowed range. */
  tasks: { min: number; def: number; max: number };
  /** Number of answer choices. */
  choices: { min: number; max: number };
  /** Pairs in a pexeso. */
  pairs: { min: number; max: number };
  minutes: string;
  readAloud: boolean;
  sounds: boolean;
}

export const PROFILES: Record<LearningProfileId, ProfileDef> = {
  objevitel: {
    id: "objevitel", title: "Objevitel", grades: "1.–2. třída", icon: "🐰", guide: "🐰",
    tasks: { min: 4, def: 6, max: 8 }, choices: { min: 2, max: 4 }, pairs: { min: 3, max: 5 },
    minutes: "3–5 min", readAloud: true, sounds: true,
  },
  badatel: {
    id: "badatel", title: "Badatel", grades: "3.–5. třída", icon: "🦊", guide: "🦊",
    tasks: { min: 5, def: 10, max: 15 }, choices: { min: 3, max: 6 }, pairs: { min: 5, max: 8 },
    minutes: "5–10 min", readAloud: false, sounds: true,
  },
  student: {
    id: "student", title: "Student", grades: "6.–9. třída", icon: "🦉", guide: "🦉",
    tasks: { min: 6, def: 12, max: 20 }, choices: { min: 4, max: 6 }, pairs: { min: 6, max: 10 },
    minutes: "5–15 min", readAloud: false, sounds: false,
  },
};

export function profileOfGrade(grade: number): LearningProfileId {
  if (grade <= 2) return "objevitel";
  if (grade <= 5) return "badatel";
  return "student";
}

export const LEVEL_NUM: Record<SubjectLevel, number> = { basic: 1, standard: 2, advanced: 3 };
export const LEVEL_TEXT: Record<SubjectLevel, string> = { basic: "začátečník", standard: "podle ročníku", advanced: "pokročilý" };

/** Settings of one child after defaults are applied. */
export interface EffectiveLearning {
  profile: LearningProfileId;
  def: ProfileDef;
  /** Level of a subject (1 basic, 2 standard, 3 advanced). */
  level: (subject: string) => number;
  subjectLevel: (subject: string) => SubjectLevel;
  tasks: number;
  readAloud: boolean;
  sounds: boolean;
  timed: boolean;
  games: Record<string, "auto" | "on" | "off">;
}

/** Same subject under different codes (older imports). */
export const subjectKey = (s: string) => (s === "cestina" ? "cesky-jazyk" : s === "anglicky-jazyk" ? "anglictina" : s);

export function effectiveLearning(grade: number, s: LearningSettings | undefined): EffectiveLearning {
  const profile = s?.profile ?? profileOfGrade(grade);
  const def = PROFILES[profile];
  const lengthFactor = s?.length === "short" ? 0.7 : s?.length === "long" ? 1.4 : 1;
  const tasks = Math.max(def.tasks.min, Math.min(def.tasks.max, Math.round(s?.tasks ?? def.tasks.def * lengthFactor)));
  const subjectLevel = (subject: string): SubjectLevel => s?.subjects?.[subjectKey(subject)] ?? s?.subjects?.[subject] ?? "standard";
  return {
    profile,
    def,
    subjectLevel,
    level: (subject) => LEVEL_NUM[subjectLevel(subject)],
    tasks,
    readAloud: s?.readAloud ?? def.readAloud,
    sounds: s?.sounds ?? def.sounds,
    timed: s?.timed ?? false,
    games: s?.games ?? {},
  };
}
