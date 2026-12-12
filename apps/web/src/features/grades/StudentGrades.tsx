import { useEffect, useState } from "react";
import { listGrades, type Grade } from "../../data/school";
import { StudentShell } from "../library/StudentShell";
import { useStudent } from "../library/student";
import { GradesView } from "./GradesView";

export function StudentGrades() {
  const { familyId, studentId, topics, profile } = useStudent();
  const allowed = profile?.showGrades === true;
  const [grades, setGrades] = useState<Grade[] | null>(null);
  useEffect(() => {
    if (allowed) listGrades(familyId, studentId).then(setGrades);
  }, [familyId, studentId, allowed]);
  return (
    <StudentShell>
      <main className="page wide">
        <h1>Moje známky</h1>
        {!allowed ? (
          profile === null ? <p className="muted">Načítám…</p> : <p className="empty-box">Přehled známek ti rodič zatím nezpřístupnil.</p>
        ) : grades === null ? <p className="muted">Načítám…</p> : <GradesView grades={grades} topics={topics ?? []} />}
      </main>
    </StudentShell>
  );
}
