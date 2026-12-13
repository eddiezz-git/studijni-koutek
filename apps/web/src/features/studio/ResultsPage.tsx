import { gameById } from "@sk/practice";
import { Fragment, useEffect, useState } from "react";
import type { AttemptDoc, ProgressDoc } from "@sk/schema";
import { listReviews, listStudentAttempts, listStudentProgress, reviewId, saveReview, type ReviewDoc } from "../../data/studio";
import { useSearchParams } from "react-router-dom";
import { ChildTabs, formatDateTime, useStudio } from "./Studio";
import { plural } from "../../ui/plural";
import type { ReviewOutcome } from "../../data/studio";

const MODE_LABEL = { learn: "procvičování", test: "test", mistakes: "oprava chyb", game: "hra" } as const;

export function ResultsPage() {
  const { students, familyId, topics, childId, setChildId } = useStudio();
  const [params] = useSearchParams();
  const [attempts, setAttempts] = useState<AttemptDoc[] | null>(null);
  const [progress, setProgress] = useState<Record<string, ProgressDoc>>({});
  const [reviews, setReviews] = useState<Record<string, ReviewDoc>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const wanted = params.get("dite");
    if (wanted && students.some((s) => s.id === wanted)) setChildId(wanted);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, students]);
  const current = childId;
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
      <h1>Výsledky</h1>
      <ChildTabs />
      {error && <p className="error">{error}</p>}

      {pending.length > 0 && (
        <section className="card stack">
          <h2>Ke kontrole: {plural(pending.length, ["odpověď", "odpovědi", "odpovědí"])}</h2>
          {pending.map(({ a, x }) => (
            <PendingReview
              key={reviewId(a.id, x.questionId)}
              title={x.reason ? `${title(a.topicId)} · ${x.reason}` : title(a.topicId)}
              when={formatDateTime(a.finishedAt)}
              prompt={x.prompt}
              response={x.response}
              expected={x.expected}
              open={x.type === "open"}
              onSave={async (outcome, feedback) => {
                await saveReview(familyId, current, a.id, x.questionId, outcome, feedback);
                setReviews({ ...reviews, [reviewId(a.id, x.questionId)]: { attemptId: a.id, questionId: x.questionId, outcome, feedback, gradedAt: null } });
              }}
            />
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
                      <td>{a.game ? `hra: ${gameById(a.game.id)?.title ?? a.game.id}` : MODE_LABEL[a.mode]}</td>
                      <td className="num">{a.game?.id === "vysvetli" ? `${a.answers.length} k posouzení` : a.game?.evidence === "practice" ? `${a.answers.length} dvojic${a.game.extraMoves ? ` · ${a.game.extraMoves} tahů navíc` : ""}` : <>{a.score.correct}/{gradable}{gradable ? ` (${Math.round((a.score.correct / gradable) * 100)} %)` : ""}</>}</td>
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
                                <li key={x.questionId} className={outcome === "correct" ? "good" : outcome === "incorrect" ? "bad-text" : outcome === "partial" ? "warn-text" : "muted"}>
                                  {outcome === "correct" ? "✓" : outcome === "incorrect" ? "✗" : outcome === "partial" ? "◐" : "?"} {x.prompt} – „{x.response}“{outcome !== "correct" && x.expected ? ` → ${x.expected}` : ""}
                                  {r?.feedback && <div className="muted small">Tvoje zpětná vazba: {r.feedback}</div>}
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

/** One answer waiting for the parent: accept, partly, reject, with optional feedback. */
function PendingReview({ title, when, prompt, response, expected, open, onSave }: { title: string; when: string; prompt: string; response: string; expected?: string; open: boolean; onSave: (o: ReviewOutcome, feedback: string) => Promise<void> }) {
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async (o: ReviewOutcome) => {
    setBusy(true);
    try {
      await onSave(o, feedback);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="review-item">
      <p className="muted small">{title} · {when}</p>
      <p><strong>{prompt}</strong></p>
      <p>Odpověď: „{response || "—"}“ {expected && <span className="muted">({open ? "vzor" : "očekáváno"}: {expected})</span>}</p>
      <label className="field">
        <span className="small">Zpětná vazba pro dítě (nepovinné)</span>
        <input value={feedback} maxLength={500} placeholder="např. Správně kyslík. Doplň ještě, že les zadržuje vodu a je domovem zvířat." onChange={(e) => setFeedback(e.target.value)} />
      </label>
      <div className="row-tight wrap">
        <button className="btn small primary" disabled={busy} onClick={() => save("correct")}>Uznat</button>
        <button className="btn small" disabled={busy} onClick={() => save("partial")}>Částečně správně</button>
        <button className="btn small" disabled={busy} onClick={() => save("incorrect")}>Neuznat</button>
      </div>
    </div>
  );
}
