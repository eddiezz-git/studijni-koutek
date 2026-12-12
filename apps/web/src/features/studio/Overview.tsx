import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { AttemptDoc, ProgressDoc } from "@sk/schema";
import type { Student } from "../../data/repo";
import { listReviews, listStudentAttempts, listStudentProgress, reviewId, setStudentFocus } from "../../data/studio";
import { loadDevice } from "../../device";
import { QUESTIONS, TOPICS, plural } from "../../ui/plural";
import { subjectLabel } from "../library/student";
import { activeFocus, inDaysText, quizCounts, quizLimits, recommend } from "../library/recommend";
import { SKINS, skinOf, type Skin } from "../../ui/skin";
import { setStudentTheme } from "../../data/studio";
import { formatDate, formatDateTime, useStudio } from "./Studio";

interface ChildData {
  attempts: AttemptDoc[];
  progress: Record<string, ProgressDoc>;
  pendingReviews: number;
}

export function Overview() {
  const { students, topics, familyId, error } = useStudio();
  const [data, setData] = useState<Record<string, ChildData>>({});

  useEffect(() => {
    students.forEach((s) =>
      Promise.all([listStudentAttempts(familyId, s.id), listStudentProgress(familyId, s.id), listReviews(familyId, s.id)]).then(
        ([attempts, progress, reviews]) => {
          const pendingReviews = attempts.reduce((n, a) => n + a.answers.filter((x) => x.outcome === "review" && !reviews[reviewId(a.id, x.questionId)]).length, 0);
          setData((prev) => ({ ...prev, [s.id]: { attempts, progress, pendingReviews } }));
        },
        () => undefined,
      ),
    );
  }, [familyId, students]);

  const drafts = (topics ?? []).filter((t) => t.status === "draft");
  const deviceReady = loadDevice()?.familyId === familyId;

  return (
    <main className="page">
      <h1>Přehled</h1>
      <p className="muted">Rodičovské studio: tady vidíš, co děti procvičují, připravíš jim opakování, importuješ učivo a stahuješ známky.</p>
      {error && <p className="error">{error}</p>}
      {!deviceReady && (
        <section className="card highlight action-panel">
          <div>
            <strong>Toto zařízení zatím nemá profily dětí</strong>
            <span>Pokud tu budou děti procvičovat, vyber je.</span>
          </div>
          <Link to="/nastaveni" className="btn primary">Vybrat děti pro toto zařízení</Link>
        </section>
      )}
      {drafts.length > 0 && (
        <section className="card highlight action-panel">
          <div>
            <strong>{plural(drafts.length, TOPICS)} {drafts.length === 1 ? "čeká" : "čekají"} na schválení</strong>
            <span>{drafts.map((t) => t.title).join(", ")}</span>
          </div>
          <Link to="/ucivo" className="btn">Otevřít Učivo</Link>
        </section>
      )}
      <div className="overview-grid">
        {students.map((s) => (
          <ChildCard key={s.id} student={s} data={data[s.id]} />
        ))}
      </div>
    </main>
  );
}

function ChildCard({ student: s, data }: { student: Student; data?: ChildData }) {
  const { topics, familyId } = useStudio();
  const [focus, setFocus] = useState(s.focus ?? null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const own = (topics ?? []).filter((t) => t.studentIds.includes(s.id) && t.status === "approved");
  const today = new Date().toISOString().slice(0, 10);
  const exams = own.filter((t) => t.examRef?.date && t.examRef.date >= today).sort((a, b) => (a.examRef!.date! < b.examRef!.date! ? -1 : 1));
  const week = new Date(Date.now() - 7 * 86_400_000);
  const list = data?.attempts ?? [];
  const recent = list.filter((a) => (a.finishedAt as { toDate: () => Date }).toDate() > week);
  const young = s.rewardMode === "per-correct";
  // Automatic recommendation (what the child would see without a prepared revision).
  const auto = data ? recommend(own, data.progress, null) : null;
  const prepared = data ? recommend(own, data.progress, activeFocus(focus)) : null;
  const shown = prepared?.byParent ? prepared : auto;
  const counts = shown ? quizCounts(shown.topic, data?.progress[shown.topic.id], quizLimits(s, young)) : null;

  const prepare = async () => {
    if (!auto || !counts) return;
    setBusy(true);
    try {
      const next = { topicId: auto.topic.id, mode: counts.mistakes > 0 ? ("mistakes" as const) : ("learn" as const), setAt: new Date().toISOString() };
      await setStudentFocus(familyId, s.id, next);
      setFocus(next);
      setMsg(
        `${s.displayName} po přihlášení uvidí nahoře „${auto.topic.title}“ s tlačítkem ${
          next.mode === "mistakes" ? `„Zopakovat ${plural(counts.mistakes, QUESTIONS)}“` : `„Procvičovat · ${plural(counts.learn, QUESTIONS)}“`
        }. Nic se nespustí, dokud na něj sama neklepne.`,
      );
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    setBusy(true);
    try {
      await setStudentFocus(familyId, s.id, null);
      setFocus(null);
      setMsg("Připravené opakování zrušeno. Dítě uvidí automatické doporučení.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card stack">
      <header className="row-between">
        <h2>{s.avatar ?? ""} {s.displayName}</h2>
        <span className="muted">{s.grade}. třída</span>
      </header>
      <p className="muted">{plural(own.length, ["schválené téma", "schválená témata", "schválených témat"])} · {plural(recent.length, ["procvičení", "procvičení", "procvičení"])} za 7 dní</p>

      {shown && counts && (
        <div className="focus-box">
          <p className="focus-line">
            <strong>{shown.topic.title}</strong>
            {shown.examInDays !== null && <> · písemka {inDaysText(shown.examInDays)}</>}
            {counts.mistakes > 0 && <> · {plural(counts.mistakes, QUESTIONS)} k zopakování</>}
          </p>
          {prepared?.byParent ? (
            <div className="row-tight wrap">
              <span className="ok small">✓ Opakování připraveno</span>
              <button className="btn small" disabled={busy} onClick={cancel}>Zrušit</button>
            </div>
          ) : (
            <button className="btn primary small" disabled={busy} onClick={prepare}>
              {counts.mistakes > 0 ? "Připravit krátké opakování" : "Připravit procvičování"}
            </button>
          )}
          {msg && <p className="muted small">{msg}</p>}
        </div>
      )}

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
      <SkinSelect student={s} />
      {data && data.pendingReviews > 0 && (
        <Link to={`/vysledky?dite=${s.id}`} className="btn small">Zkontrolovat {plural(data.pendingReviews, ["odpověď", "odpovědi", "odpovědí"])}</Link>
      )}
    </section>
  );
}

/** Look of the child's pages (ADR-018). */
function SkinSelect({ student: s }: { student: Student }) {
  const { familyId, patchStudent } = useStudio();
  const value = skinOf(s.theme);
  const change = async (v: Skin) => {
    patchStudent(s.id, { theme: v });
    await setStudentTheme(familyId, s.id, v).catch(() => patchStudent(s.id, { theme: value }));
  };
  return (
    <label className="row-tight wrap">
      <span className="muted small">Vzhled:</span>
      <select value={value} onChange={(e) => void change(e.target.value as Skin)} aria-label={`Vzhled pro ${s.displayName}`}>
        {SKINS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
      </select>
    </label>
  );
}
