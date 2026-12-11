import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { ProgressDoc } from "@sk/schema";
import { getProgress } from "../../data/repo";
import { SpeakButton } from "../../ui/SpeakButton";
import { Flashcards } from "../flashcards/Flashcards";
import { useStudent } from "../library/student";
import { SubjectChip } from "../../ui/subjects";
import { loadDraft } from "../quiz/draft";

type Tab = "notes" | "cards" | "practice";

export function TopicPage() {
  const { topicId = "" } = useParams();
  const { topics, familyId, studentId, young } = useStudent();
  const navigate = useNavigate();
  const topic = topics?.find((t) => t.id === topicId);
  const [progress, setProgress] = useState<ProgressDoc | null>(null);
  const [hasDraft, setHasDraft] = useState(false);
  const [params] = useSearchParams();
  const wanted = params.get("tab");
  const [tab, setTab] = useState<Tab>(wanted === "notes" || wanted === "cards" || wanted === "practice" ? wanted : young ? "practice" : "notes");

  useEffect(() => {
    getProgress(familyId, studentId, topicId).then(setProgress);
    loadDraft(studentId, topicId).then((d) => setHasDraft(Boolean(d)));
  }, [familyId, studentId, topicId]);

  if (!topics) return <main className="page muted">Načítám…</main>;
  if (!topic) return <main className="page"><p>Téma nebylo nalezeno.</p><Link to="/">← Zpět</Link></main>;

  const mistakes = Object.values(progress?.questions ?? {}).filter((q) => q.lastWasWrong).length;

  return (
    <main className="page">
      <header className="topbar">
        <Link to="/" className="btn small ghost" aria-label="Zpět">←</Link>
        <div>
          <SubjectChip subject={topic.subject} />
          <h1>{topic.title}</h1>
        </div>
      </header>

      <div className="tabs" role="tablist">
        {!young && topic.notes.length > 0 && (
          <button role="tab" aria-selected={tab === "notes"} className={tab === "notes" ? "on" : ""} onClick={() => setTab("notes")}>Výpisky</button>
        )}
        {topic.flashcards.length > 0 && (
          <button role="tab" aria-selected={tab === "cards"} className={tab === "cards" ? "on" : ""} onClick={() => setTab("cards")}>Kartičky</button>
        )}
        <button role="tab" aria-selected={tab === "practice"} className={tab === "practice" ? "on" : ""} onClick={() => setTab("practice")}>Procvičování</button>
      </div>

      {tab === "notes" && (
        <ul className="notes">
          {topic.notes.map((n) => (
            <li key={n.id}>
              <span>{n.text}</span>
              {n.extension && <span className="tag" title="Informace navíc mimo učebnici">navíc</span>}
              <SpeakButton text={n.text} lang={topic.lang} />
            </li>
          ))}
        </ul>
      )}

      {tab === "cards" && <Flashcards topic={topic} progress={progress} onProgress={setProgress} />}

      {tab === "practice" && (
        <div className="stack">
          {topic.questions.length === 0 && <p className="muted">Téma zatím nemá otázky.</p>}
          {hasDraft && (
            <button className="btn primary big" onClick={() => navigate(`/tema/${topic.id}/kviz/pokracovat`)}>Pokračovat v rozdělaném</button>
          )}
          {topic.questions.length > 0 && (
            <>
              <button className="btn primary big" onClick={() => navigate(`/tema/${topic.id}/kviz/learn`)}>
                {young ? "Hrát a učit se" : "Procvičovat (s nápovědou)"}
              </button>
              {!young && (
                <button className="btn big" onClick={() => navigate(`/tema/${topic.id}/kviz/test`)}>Test nanečisto</button>
              )}
              {mistakes > 0 && (
                <button className="btn big" onClick={() => navigate(`/tema/${topic.id}/kviz/mistakes`)}>
                  Opravit chyby ({mistakes})
                </button>
              )}
            </>
          )}
          {progress?.attempts ? (
            <p className="muted">
              Procvičeno {progress.attempts}×{!young && progress.bestPercent !== undefined ? ` · nejlepší výsledek ${progress.bestPercent} %` : ""}
            </p>
          ) : null}
        </div>
      )}
    </main>
  );
}
