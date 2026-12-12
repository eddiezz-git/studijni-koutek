import { useEffect, useState } from "react";
import { listGrades, type Grade } from "../../data/school";
import { StudentShell } from "../library/StudentShell";
import { useStudent } from "../library/student";
import { GradesView } from "./GradesView";

export function StudentGrades() {
  const { familyId, studentId, topics } = useStudent();
  const [grades, setGrades] = useState<Grade[] | null>(null);
  useEffect(() => {
    listGrades(familyId, studentId).then(setGrades);
  }, [familyId, studentId]);
  return (
    <StudentShell>
      <main className="page wide">
        <h1>Známky ze školy</h1>
        {grades === null ? <p className="muted">Načítám…</p> : <GradesView grades={grades} topics={topics ?? []} />}
      </main>
    </StudentShell>
  );
}
