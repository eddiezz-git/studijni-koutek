import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { ProgressDoc } from "@sk/schema";
import { getProgress } from "../../data/repo";
import { SpeakButton } from "../../ui/SpeakButton";
import { Flashcards } from "../flashcards/Flashcards";
import { useStudent } from "../library/student";
import { SubjectChip } from "../../ui/subjects";
import { loadDraft } from "../quiz/draft";
import { quizCounts, quizLimits } from "../library/recommend";
import { QUESTIONS, plural } from "../../ui/plural";
import { playable, topicGames } from "../games/menu";
import { GAME_MODES, type GameMode } from "@sk/practice";
import { useHasVoice } from "../games/voice";

type Tab = "notes" | "cards" | "practice" | "games";

export function TopicPage() {
  const { topicId = "" } = useParams();
  const { topics, familyId, studentId, young, profile } = useStudent();
  const navigate = useNavigate();
  const topic = topics?.find((t) => t.id === topicId);
  const [progress, setProgress] = useState<ProgressDoc | null>(null);
  const [draft, setDraft] = useState<{ done: number; total: number } | null>(null);
  const [params] = useSearchParams();
  const wanted = params.get("tab");
  const [tab, setTab] = useState<Tab>(wanted === "notes" || wanted === "cards" || wanted === "practice" || wanted === "games" ? wanted : young ? "practice" : "notes");
  const voice = useHasVoice();
  const [mode, setMode] = useState<GameMode>("doporuceno");

  useEffect(() => {
    getProgress(familyId, studentId, topicId).then(setProgress);
    loadDraft(studentId, topicId).then((d) => setDraft(d ? { done: d.answers.length, total: d.itemIds.length } : null));
  }, [familyId, studentId, topicId]);

  if (!topics) return <main className="page muted">Načítám…</main>;
  if (!topic) return <main className="page"><p>Téma nebylo nalezeno.</p><Link to="/">← Zpět</Link></main>;

  const counts = quizCounts(topic, progress, quizLimits(profile, young));
  // Games the child may play (ADR-028); hidden and unsuitable ones are not shown at all.
  const games = profile ? playable(topicGames(topic, { id: studentId, grade: profile.grade, learning: profile.learning }, voice).options) : [];
  const mistakes = counts.mistakes;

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
        {games.length > 0 && (
          <button role="tab" aria-selected={tab === "games"} className={tab === "games" ? "on" : ""} onClick={() => setTab("games")}>🎲 Hry</button>
        )}
      </div>

      {tab === "games" && !young && (
        <div className="seg-tabs game-modes" role="radiogroup" aria-label="Co procvičit">
          {GAME_MODES.map((m) => (
            <button key={m.id} role="radio" aria-checked={mode === m.id} className={mode === m.id ? "on" : ""} title={m.text} onClick={() => setMode(m.id)}>{m.label}</button>
          ))}
        </div>
      )}
      {tab === "games" && (
        <div className="game-tiles child">
          {games.map((g) => (
            <Link key={g.def.id} className="game-tile" to={`/hra/${topic.id}/${g.def.id}${mode !== "doporuceno" ? `?rezim=${mode}` : ""}`}>
              <span className="game-icon" aria-hidden="true">{g.def.icon}</span>
              <span className="game-name">{young ? g.def.kidTitle ?? g.def.title : g.def.title}</span>
              {!young && <span className="muted small">{g.def.desc}</span>}
            </Link>
          ))}
        </div>
      )}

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
          {draft && (
            <button className="btn primary big" onClick={() => navigate(`/tema/${topic.id}/kviz/pokracovat`)}>▶️ Pokračovat v rozdělaném ({draft.done} z {draft.total})</button>
          )}
          {topic.questions.length > 0 && (
            <>
              <button className="btn primary big" onClick={() => navigate(`/tema/${topic.id}/kviz/learn`)}>
                {young ? `Hrát a učit se · ${plural(counts.learn, QUESTIONS)}` : `Procvičovat s nápovědou · ${plural(counts.learn, QUESTIONS)}`}
              </button>
              {!young && (
                <button className="btn big" onClick={() => navigate(`/tema/${topic.id}/kviz/test`)}>Test nanečisto · {plural(counts.test, QUESTIONS)}</button>
              )}
              {mistakes > 0 && (
                <button className="btn big" onClick={() => navigate(`/tema/${topic.id}/kviz/mistakes`)}>
                  🔁 Opravit chyby · {plural(mistakes, QUESTIONS)}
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
