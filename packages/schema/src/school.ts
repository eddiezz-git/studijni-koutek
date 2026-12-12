import { z } from "zod";
import { IsoDate, NonEmptyText, StudentPseudonym } from "./primitives.js";

/**
 * School data exchanged from Edookit (format rsp.school, ADR-015).
 * Version 1 carries grades; exams and assignments can follow as new arrays.
 * Children appear only as pseudonym + school grade (year), never by name.
 */
export const PACKAGE_SCHOOL = "rsp.school";

/** Category of an evaluation. "summary" = quarter/term total, not part of averages. */
export const GradeCategory = z.enum(["regular", "written", "summary", "other"]);
export type GradeCategory = z.infer<typeof GradeCategory>;

export const SchoolGrade = z.object({
  /** Edookit evaluation id (digits). */
  edookitId: z.string().regex(/^\d{1,15}$/, "edookitId jsou číslice"),
  date: IsoDate,
  /** Subject code like in topics (matematika, cesky-jazyk …). */
  subject: z.string().regex(/^[a-z0-9-]{2,40}$/, "Předmět jako krátký kód, např. matematika"),
  /** Subject as the school calls it. */
  subjectName: NonEmptyText,
  group: z.string().optional(),
  category: GradeCategory,
  /** Category as shown in Edookit ("Písemná práce", "Obecné hodnocení"). */
  categoryLabel: z.string().optional(),
  title: z.string().default(""),
  /** Mark as shown in Edookit: "1", "2-", "nehodnocena", or a verbal evaluation. */
  mark: NonEmptyText,
  weight: z.number().positive().max(100).optional(),
  note: z.string().optional(),
  teacher: z.string().optional(),
  /** Edookit assignment id of the related written test. */
  examEdookitId: z.string().regex(/^\d{1,15}$/).optional(),
});
export type SchoolGrade = z.infer<typeof SchoolGrade>;

export const SchoolPackageV1 = z.object({
  schema: z.literal(PACKAGE_SCHOOL),
  schemaVersion: z.literal(1),
  generatedAt: z.string().datetime({ offset: true }).optional(),
  source: z.literal("edookit").default("edookit"),
  schoolYear: z.string().regex(/^\d{4}\/\d{2}$/).optional(),
  students: z
    .array(
      z.object({
        student: StudentPseudonym,
        /** School year of the child (1–13), used to match the child on import. */
        grade: z.number().int().min(1).max(13),
        grades: z.array(SchoolGrade).default([]),
      }),
    )
    .min(1, "Soubor musí obsahovat alespoň jedno dítě"),
});
export type SchoolPackage = z.infer<typeof SchoolPackageV1>;

/**
 * Numeric value of a Czech mark for averages: "1" → 1, "2-" → 2.5, "1+" → 0.75 is not
 * used in Czech schools, so "+" counts as the plain mark. Not a number (nehodnocena,
 * omluven, verbal text) → null.
 */
export function markValue(mark: string): number | null {
  const m = mark.trim().match(/^([1-5])\s*([+\-–−])?$/);
  if (!m) return null;
  const base = Number(m[1]);
  return m[2] && m[2] !== "+" ? Math.min(5, base + 0.5) : base;
}

/** Weighted average of regular marks (summary evaluations and non-numeric marks excluded). */
export function gradeAverage(grades: Pick<SchoolGrade, "mark" | "weight" | "category">[]): { average: number | null; count: number } {
  let sum = 0;
  let weights = 0;
  let count = 0;
  for (const g of grades) {
    if (g.category === "summary") continue;
    const v = markValue(g.mark);
    if (v === null) continue;
    const w = g.weight ?? 1;
    sum += v * w;
    weights += w;
    count++;
  }
  return { average: weights > 0 ? sum / weights : null, count };
}

export type SchoolValidationResult =
  | { ok: true; data: SchoolPackage }
  | { ok: false; errors: { path: string; message: string }[] };

export function validateSchoolPackageText(text: string): SchoolValidationResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^[\s\S]*?```(?:json)?\s*/i, (m) => (m.includes("```") ? "" : m)).replace(/```[\s\S]*$/, ""));
  } catch (e) {
    return { ok: false, errors: [{ path: "", message: `Neplatný JSON: ${(e as Error).message}` }] };
  }
  const parsed = SchoolPackageV1.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) };
  }
  const errors: { path: string; message: string }[] = [];
  parsed.data.students.forEach((s, i) => {
    const seen = new Set<string>();
    s.grades.forEach((g, j) => {
      if (seen.has(g.edookitId)) errors.push({ path: `students.${i}.grades.${j}.edookitId`, message: `Duplicitní hodnocení ${g.edookitId}` });
      seen.add(g.edookitId);
    });
  });
  return errors.length ? { ok: false, errors } : { ok: true, data: parsed.data };
}

/** Firestore document of a grade: families/{f}/students/{s}/school/g-{edookitId}. */
/** topicId: topic to practise, set by the parent (kept across re-imports). */
export type SchoolGradeDoc = SchoolGrade & { kind: "grade"; source: "edookit"; importedAt: string; topicId?: string; recommended?: boolean };

export const gradeDocId = (edookitId: string) => `g-${edookitId}`;

/* ── Linking grades to study topics ─────────────────────────────────── */

export interface TopicLike {
  id: string;
  subject: string;
  title: string;
  description?: string;
  examRef?: { date?: string; edookitId?: string | null };
}

const STOP = new Set(["opakovani", "test", "pisemka", "prace", "hodnoceni", "obecne", "aktivita", "tema", "cast", "uvod"]);

function stems(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4 && !STOP.has(w))
      .map((w) => w.slice(0, 5)),
  );
}

/**
 * Topic to practise for a grade: the same Edookit written test first
 * ("exam"), otherwise the same subject with matching words in the titles
 * ("text", a suggestion for the parent to confirm).
 */
export function suggestTopicForGrade(
  grade: Pick<SchoolGrade, "subject" | "title" | "date" | "examEdookitId">,
  topics: TopicLike[],
): { topicId: string; reason: "exam" | "text"; score: number } | null {
  if (grade.examEdookitId) {
    const t = topics.find((x) => x.examRef?.edookitId && x.examRef.edookitId === grade.examEdookitId);
    if (t) return { topicId: t.id, reason: "exam", score: 100 };
  }
  const g = stems(grade.title);
  if (!g.size) return null;
  let best: { topicId: string; reason: "text"; score: number } | null = null;
  for (const t of topics) {
    if (t.subject !== grade.subject) continue;
    const words = stems(`${t.title} ${t.description ?? ""}`);
    let score = 0;
    g.forEach((w) => {
      if (words.has(w)) score++;
    });
    if (!score) continue;
    const examDate = t.examRef?.date;
    if (examDate && Math.abs(Date.parse(examDate) - Date.parse(grade.date)) <= 14 * 86_400_000) score += 0.5;
    if (!best || score > best.score) best = { topicId: t.id, reason: "text", score };
  }
  return best;
}
