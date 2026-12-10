import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { AttemptDoc } from "@sk/schema";
import { listStudentAttempts } from "../../data/studio";
import { loadDevice } from "../../device";
import { subjectLabel } from "../library/student";
import { formatDate, formatDateTime, useStudio } from "./Studio";

export function Overview() {
  const { students, topics, familyId, error } = useStudio();
  const [attempts, setAttempts] = useState<Record<string, AttemptDoc[]>>({});

  useEffect(() => {
    students.forEach((s) => listStudentAttempts(familyId, s.id).then((a) => setAttempts((prev) => ({ ...prev, [s.id]: a })), () => undefined));
  }, [familyId, students]);

  const drafts = (topics ?? []).filter((t) => t.status === "draft");
  const today = new Date().toISOString().slice(0, 10);
  const week = new Date(Date.now() - 7 * 86_400_000);

  return (
    <main className="page">
      <h1>Přehled</h1>
      {error && <p className="error">{error}</p>}
      {loadDevice()?.familyId !== familyId && (
        <Link to="/nastaveni" className="card highlight">
          <strong>Toto zařízení zatím nemá profily dětí</strong>
          <span>Pokud tu budou děti procvičovat, vyber je v Nastavení.</span>
        </Link>
      )}
      {drafts.length > 0 && (
        <Link to="/ucivo" className="card highlight">
          <strong>{drafts.length} {drafts.length === 1 ? "téma čeká" : "témata čekají"} na schválení</strong>
          <span>{drafts.map((t) => t.title).join(", ")}</span>
        </Link>
      )}
      <div className="overview-grid">
        {students.map((s) => {
          const own = (topics ?? []).filter((t) => t.studentIds.includes(s.id) && t.status === "approved");
          const exams = own.filter((t) => t.examRef?.date && t.examRef.date >= today).sort((a, b) => (a.examRef!.date! < b.examRef!.date! ? -1 : 1));
          const list = attempts[s.id] ?? [];
          const recent = list.filter((a) => (a.finishedAt as { toDate: () => Date }).toDate() > week);
          const review = list.reduce((n, a) => n + a.answers.filter((x) => x.outcome === "review").length, 0);
          return (
            <section key={s.id} className="card stack">
              <header className="row-between">
                <h2>{s.avatar ?? ""} {s.displayName}</h2>
                <span className="muted">{s.grade}. třída</span>
              </header>
              <p className="muted">{own.length} schválených témat · {recent.length} procvičení za 7 dní</p>
              {exams.length > 0 && (
                <div>
                  <strong>Nadcházející písemky</strong>
                  <ul className="plain">
                    {exams.slice(0, 3).map((t) => (
                      <li key={t.id}>{formatDate(t.examRef?.date)} – {subjectLabel(t.subject)}: {t.title}</li>
                    ))}
                  </ul>
                </div>
              )}
              {list[0] && (
                <p className="muted">
                  Naposledy: {formatDateTime(list[0].finishedAt)}, {topics?.find((t) => t.id === list[0]!.topicId)?.title ?? list[0].topicId} ({list[0].score.correct}/{list[0].score.total})
                </p>
              )}
              {review > 0 && <Link to="/vysledky">{review} odpovědí čeká na tvé ohodnocení</Link>}
            </section>
          );
        })}
      </div>
    </main>
  );
}
