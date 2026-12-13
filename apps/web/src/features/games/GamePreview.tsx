// Parent's preview of a game as the child sees it. Nothing is written.
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { effectiveLearning, gameById } from "@sk/practice";
import type { LearningSettings } from "@sk/schema";
import { useStudio } from "../studio/Studio";
import { GamePlayer } from "./GamePlayer";

export function GamePreview() {
  const { studentId = "", topicId = "", gameId = "" } = useParams();
  const { familyId, students, topics } = useStudio();
  const navigate = useNavigate();
  const state = useLocation().state as { learning?: LearningSettings; grade?: number } | null;
  const child = students.find((s) => s.id === studentId);
  const topic = topics?.find((t) => t.id === topicId);
  const def = gameById(gameId);
  if (!topics || !students.length) return <main className="page muted">Načítám…</main>;
  if (!child || !topic || !def) return <main className="page"><p>Hra nebyla nalezena.</p></main>;
  const grade = state?.grade ?? child.grade;
  const learning = effectiveLearning(grade, state?.learning ?? child.learning);
  if (def.link) return <main className="page narrow"><h1>{def.icon} {def.title}</h1><p>Dítěti se otevře chytrý trénink násobilky a dělení v Matematické rozcvičce.</p><button className="btn" onClick={() => navigate("/aktivity")}>← Zpět</button></main>;
  return (
    <div data-age={learning.profile === "objevitel" ? "young" : "older"} className="preview-frame">
      <GamePlayer key={`${topic.id}/${def.id}`} familyId={familyId} topic={topic} def={def} learning={learning} grade={grade} preview onFinish={async () => ({ grown: [], badges: [], record: null })} onExit={() => navigate("/aktivity")} />
    </div>
  );
}
