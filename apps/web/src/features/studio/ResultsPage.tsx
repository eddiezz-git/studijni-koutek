import { Fragment, useEffect, useState } from "react";
import type { AttemptDoc, ProgressDoc } from "@sk/schema";
import { listReviews, listStudentAttempts, listStudentProgress, reviewId, saveReview, type ReviewDoc } from "../../data/studio";
import { formatDateTime, useStudio } from "./Studio";

const MODE_LABEL = { learn: "procvičování", test: "test", mistakes: "oprava chyb" } as const;

export function ResultsPage() {
  const { students, familyId, topics } = useStudio();
  const [studentId, setStudentId] = useState("");
  const [attempts, setAttempts] = useState<AttemptDoc[] | null>(null);
  const [progress, setProgress] = useState<Record<string, ProgressDoc>>({});
  const [reviews, setReviews] = useState<Record<string, ReviewDoc>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState("");

  const current = studentId || students[0]?.id || "";
  useEffect(() => {
    if (!current) return;
    setAttempts(null);
    Promise.all([listStudentAttempts(familyId, current), listStudentProgress(familyId, current), listReviews(familyId, current)]).then(
      ([a, p, r]) => {
        setAttempts(a);
        setProgress(p);
        setReviews(r);
      },
      (e: Error) => setError(e.message),
    );
  }, [familyId, current]);

  const title = (id: string) => topics?.find((t) => t.id === id)?.title ?? id;
  const pending = (attempts ?? []).flatMap((a) => a.answers.filter((x) => x.outcome === "review" && !reviews[reviewId(a.id, x.questionId)]).map((x) => ({ a, x })));

  const problems = Object.entries(progress).flatMap(([topicId, p]) => {
    const topic = topics?.find((t) => t.id === topicId);
    return Object.entries(p.questions ?? {})
      .filter(([, q]) => q.wrong >= 2 || q.lastWasWrong)
      .map(([qid, q]) => ({ topicId, qid, q, prompt: topic?.questions.find((x) => x.id === qid)?.prompt ?? qid }));
  }).sort((a, b) => b.q.wrong - a.q.wrong);

  return (
    <main className="page">
      <header className="row-between">
        <h1>Výsledky</h1>
        <select value={current} onChange={(e) => setStudentId(e.target.value)} aria-label="Dítě">
          {students.map((s) => <option key={s.id} value={s.id}>{s.displayName}</option>)}
        </select>
      </header>
      {error && <p className="error">{error}</p>}

      {pending.length > 0 && (
        <section className="card stack">
          <h2>Ke kontrole ({pending.length})</h2>
          {pending.map(({ a, x }) => (
            <div key={reviewId(a.id, x.questionId)} className="review-item">
              <p className="muted small">{title(a.topicId)} · {formatDateTime(a.finishedAt)}</p>
              <p><strong>{x.prompt}</strong></p>
              <p>Odpověď: „{x.response || "—"}“ {x.expected && <span className="muted">({x.type === "open" ? "vzor" : "očekáváno"}: {x.expected})</span>}</p>
              <div className="row-tight">
                {(["correct", "incorrect"] as const).map((outcome) => (
                  <button
                    key={outcome}
                    className={`btn small ${outcome === "correct" ? "primary" : ""}`}
                    onClick={async () => {
                      await saveReview(familyId, current, a.id, x.questionId, outcome);
                      setReviews({ ...reviews, [reviewId(a.id, x.questionId)]: { attemptId: a.id, questionId: x.questionId, outcome, gradedAt: null } });
                    }}
                  >
                    {outcome === "correct" ? "Uznat" : "Neuznat"}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {problems.length > 0 && (
        <section className="card stack">
          <h2>Opakovaně chybné otázky</h2>
          <ul className="plain">
            {problems.slice(0, 15).map((p) => (
              <li key={`${p.topicId}-${p.qid}`}>{p.prompt} <span className="muted small">– {title(p.topicId)}, chyb {p.q.wrong} z {p.q.seen}</span></li>
            ))}
          </ul>
        </section>
      )}

      <section className="stack">
        <h2>Historie</h2>
        {attempts === null && !error && <p className="muted">Načítám…</p>}
        {attempts?.length === 0 && <p className="muted">Zatím žádné procvičování.</p>}
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr><th>Kdy</th><th>Téma</th><th>Režim</th><th className="num">Výsledek</th><th className="num">Čas</th></tr>
            </thead>
            <tbody>
              {attempts?.map((a) => {
                const gradable = a.answers.filter((x) => x.outcome !== "review").length;
                return (
                  <Fragment key={a.id}>
                    <tr className="clickable" onClick={() => setOpen(open === a.id ? null : a.id)}>
                      <td>{formatDateTime(a.finishedAt)}</td>
                      <td>{title(a.topicId)}</td>
                      <td>{MODE_LABEL[a.mode]}</td>
                      <td className="num">{a.score.correct}/{gradable}{gradable ? ` (${Math.round((a.score.correct / gradable) * 100)} %)` : ""}</td>
                      <td className="num">{a.durationMs ? `${Math.max(1, Math.round(a.durationMs / 60000))} min` : ""}</td>
                    </tr>
                    {open === a.id && (
                      <tr>
                        <td colSpan={5}>
                          <ul className="plain">
                            {a.answers.map((x) => {
                              const r = reviews[reviewId(a.id, x.questionId)];
                              const outcome = r?.outcome ?? x.outcome;
                              return (
                                <li key={x.questionId} className={outcome === "correct" ? "good" : outcome === "incorrect" ? "bad-text" : "muted"}>
                                  {outcome === "correct" ? "✓" : outcome === "incorrect" ? "✗" : "?"} {x.prompt} – „{x.response}“{outcome !== "correct" && x.expected ? ` → ${x.expected}` : ""}
                                </li>
                              );
                            })}
                          </ul>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      <p className="muted small">Výsledky doma nejsou důkazem zvládnutí učiva a souvislost se školními známkami nemusí být příčinná.</p>
    </main>
  );
}
