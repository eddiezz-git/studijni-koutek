import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../../session";
import { subjectLabel, useStudent } from "./student";

function examLabel(date?: string): string | null {
  if (!date) return null;
  const d = new Date(`${date}T12:00:00`);
  const days = Math.round((d.getTime() - Date.now()) / 86_400_000);
  if (days < 0) return null;
  if (days === 0) return "písemka dnes";
  if (days === 1) return "písemka zítra";
  return `písemka ${d.getDate()}. ${d.getMonth() + 1}.`;
}

export function StudentHome() {
  const { topics, error, displayName, avatar, young, topicsFromCache } = useStudent();
  const { signOutAll } = useSession();
  const [subject, setSubject] = useState<string>("");

  const subjects = useMemo(() => [...new Set((topics ?? []).map((t) => t.subject))].sort(), [topics]);
  const visible = (topics ?? []).filter((t) => !subject || t.subject === subject);
  const upcoming = (topics ?? [])
    .filter((t) => examLabel(t.examRef?.date))
    .sort((a, b) => (a.examRef!.date! < b.examRef!.date! ? -1 : 1))[0];

  return (
    <main className="page">
      <header className="topbar">
        <span className="avatar">{avatar}</span>
        <h1>{young ? `Ahoj, ${displayName}!` : displayName}</h1>
        <button className="btn small ghost" onClick={() => signOutAll(false)}>Odhlásit</button>
      </header>

      {upcoming && (
        <Link to={`/tema/${upcoming.id}`} className="card highlight">
          <strong>Nejbližší: {examLabel(upcoming.examRef?.date)}</strong>
          <span>{upcoming.title}</span>
        </Link>
      )}

      {!young && subjects.length > 1 && (
        <div className="chips" role="tablist" aria-label="Předměty">
          <button className={!subject ? "chip on" : "chip"} onClick={() => setSubject("")}>Vše</button>
          {subjects.map((s) => (
            <button key={s} className={subject === s ? "chip on" : "chip"} onClick={() => setSubject(s)}>{subjectLabel(s)}</button>
          ))}
        </div>
      )}

      {error && <p className="error">Učivo se nepodařilo načíst. {error}</p>}
      {topics === null && !error && <p className="muted">Načítám učivo…</p>}
      {topics?.length === 0 && (
        <p className="muted">{topicsFromCache ? "Učivo zatím není stažené. Připoj se k internetu." : "Zatím tu není žádné učivo."}</p>
      )}

      <div className="topic-grid">
        {visible.map((t) => (
          <Link key={t.id} to={`/tema/${t.id}`} className="topic-card">
            <span className="subject">{subjectLabel(t.subject)}</span>
            <span className="title">{t.title}</span>
            <span className="meta">
              {examLabel(t.examRef?.date) ?? `${t.questions.length} otázek · ${t.flashcards.length} kartiček`}
            </span>
          </Link>
        ))}
      </div>
    </main>
  );
}
