// School data imported from Edookit (rsp.school): grades in families/{f}/students/{s}/school.
import { gradeDocId, type SchoolGrade, type SchoolGradeDoc } from "@sk/schema";
import { collection, deleteField, doc, getDocs, query, updateDoc, where, writeBatch } from "firebase/firestore";
import { db } from "../firebase";

export type Grade = SchoolGradeDoc & { id: string };

const schoolCol = (familyId: string, studentId: string) => collection(db, `families/${familyId}/students/${studentId}/school`);

/** onlyRecommended: what a child without the full overview may read (rules, ADR-017). */
export async function listGrades(familyId: string, studentId: string, onlyRecommended = false): Promise<Grade[]> {
  try {
    const q = onlyRecommended
      ? query(schoolCol(familyId, studentId), where("kind", "==", "grade"), where("recommended", "==", true))
      : query(schoolCol(familyId, studentId), where("kind", "==", "grade"));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as SchoolGradeDoc) }))
      .sort((a, b) => b.date.localeCompare(a.date) || b.edookitId.localeCompare(a.edookitId));
  } catch {
    return []; // offline and not cached yet
  }
}

const comparable = (g: SchoolGrade) => JSON.stringify([g.date, g.subject, g.title, g.mark, g.weight ?? null, g.note ?? null, g.category, g.teacher ?? null, g.examEdookitId ?? null]);

/** Compare incoming grades with stored ones: what would be new, changed, unchanged. */
export function diffGrades(existing: Grade[], incoming: SchoolGrade[]): { added: number; changed: number; same: number } {
  const byId = new Map(existing.map((g) => [g.edookitId, g]));
  let added = 0;
  let changed = 0;
  let same = 0;
  for (const g of incoming) {
    const old = byId.get(g.edookitId);
    if (!old) added++;
    else if (comparable(old) !== comparable(g)) changed++;
    else same++;
  }
  return { added, changed, same };
}

const OPTIONAL = ["group", "categoryLabel", "weight", "note", "teacher", "examEdookitId"] as const; // topicId and recommended are the parent's and stay

/** Link a grade to a topic to practise (null removes the link). Parent only. */
export function setGradeTopic(familyId: string, studentId: string, gradeId: string, topicId: string | null): Promise<void> {
  return updateDoc(doc(schoolCol(familyId, studentId), gradeId), { topicId: topicId ?? deleteField() });
}

/** Mark a grade as the reason of a recommendation (the child may then see it). */
export function setGradeRecommended(familyId: string, studentId: string, gradeId: string, on: boolean): Promise<void> {
  return updateDoc(doc(schoolCol(familyId, studentId), gradeId), { recommended: on ? true : deleteField() });
}

/** Write grades (new and changed); existing ones that are not in the file stay. */
export async function importGrades(familyId: string, studentId: string, grades: SchoolGrade[]): Promise<number> {
  const importedAt = new Date().toISOString();
  let written = 0;
  for (let i = 0; i < grades.length; i += 400) {
    const batch = writeBatch(db);
    for (const g of grades.slice(i, i + 400)) {
      const data: Omit<SchoolGradeDoc, "topicId"> = { ...g, kind: "grade", source: "edookit", importedAt };
      // Merge keeps the parent's topic link; optional fields missing in the file are removed.
      const fields: Record<string, unknown> = { ...data };
      for (const k of OPTIONAL) if (fields[k] === undefined) fields[k] = deleteField();
      batch.set(doc(schoolCol(familyId, studentId), gradeDocId(g.edookitId)), fields, { merge: true });
      written++;
    }
    await batch.commit();
  }
  return written;
}
