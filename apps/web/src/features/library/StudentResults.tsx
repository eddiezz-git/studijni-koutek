import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { AttemptDoc } from "@sk/schema";
import { listAttempts } from "../../data/repo";
import { listReviews, reviewId, type ReviewDoc } from "../../data/studio";
import { SubjectChip } from "../../ui/subjects";
import { StudentShell } from "./StudentShell";
import { useStudent } from "./student";
import { attemptPercent } from "./StudentHome";

const MODE_LABEL: Record<string, string> = { learn: "Procvičování", test: "Test nanečisto", mistakes: "Oprava chyb" };

function when(value: unknown): string {
  const d = value && typeof value === "object" && "toDate" in value ? (value as { toDate: () => Date }).toDate() : null;
  if (!d) return "";
  return `${d.getDate()}. ${d.getMonth() + 1}. ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** The child's own finished quizzes, newest first. */
export function StudentResults() {
  const { familyId, studentId, topics } = useStudent();
  const [attempts, setAttempts] = useState<AttemptDoc[] | null>(null);
  const [reviews, setReviews] = useState<Record<string, ReviewDoc>>({});
  useEffect(() => {
    listAttempts(familyId, studentId).then(setAttempts, () => setAttempts([]));
    listReviews(familyId, studentId).then(setReviews, () => setReviews({}));
  }, [familyId, studentId]);
  const graded = (attempts ?? []).flatMap((a) =>
    a.answers.filter((x) => x.outcome === "review" && reviews[reviewId(a.id, x.questionId)]).map((x) => ({ a, x, r: reviews[reviewId(a.id, x.questionId)]! })),
  );
  const topic = (id: string) => topics?.find((t) => t.id === id);

  return (
    <StudentShell attempts={attempts?.length}>
      <main className="page wide">
        <h1>Moje výsledky</h1>
        {graded.length > 0 && (
          <section className="card stack">
            <h2>Rodič ohodnotil tvoje odpovědi</h2>
            {graded.slice(0, 10).map(({ a, x, r }) => (
              <div key={`${a.id}-${x.questionId}`} className={`parent-review ${r.outcome}`}>
                <p className="small muted">{topic(a.topicId)?.title ?? ""}</p>
                <p><strong>{x.prompt}</strong></p>
                <p>Tvoje odpověď: „{x.response || "—"}“</p>
                <p className="verdict">{r.outcome === "correct" ? "✓ Uznáno" : r.outcome === "partial" ? "◐ Částečně správně" : "✗ Zatím ne"}</p>
                {r.feedback && <p className="feedback-text">💬 {r.feedback}</p>}
              </div>
            ))}
          </section>
        )}
        {attempts === null && <p className="muted">Načítám…</p>}
        {attempts?.length === 0 && <p className="empty-box">Zatím žádný kvíz. Vyber si téma a zkus to!</p>}
        {attempts && attempts.length > 0 && (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr><th>Kdy</th><th>Předmět</th><th>Téma</th><th>Druh</th><th className="num">Výsledek</th><th className="num">Hvězdy</th></tr>
              </thead>
              <tbody>
                {attempts.map((a) => {
                  const t = topic(a.topicId);
                  const pct = attemptPercent(a) ?? 0;
                  const review = a.answers.filter((x) => x.outcome === "review").length;
                  return (
                    <tr key={a.id}>
                      <td className="nowrap">{when(a.finishedAt)}</td>
                      <td>{t ? <SubjectChip subject={t.subject} /> : null}</td>
                      <td>{t ? <Link to={`/tema/${t.id}`} className="topic-link">{t.title}</Link> : <span className="muted">téma už není k dispozici</span>}</td>
                      <td>{MODE_LABEL[a.mode] ?? a.mode}</td>
                      <td className="num"><span className={`score ${pct >= 75 ? "hi" : pct >= 50 ? "mid" : "lo"}`}>{a.score.correct}/{a.score.total - review} · {pct} %</span>{review ? <div className="muted small">{review} čeká na rodiče</div> : null}</td>
                      <td className="num">{a.stars ? "⭐".repeat(Math.min(a.stars, 3)) + (a.stars > 3 ? ` ${a.stars}` : "") : "–"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </StudentShell>
  );
}
