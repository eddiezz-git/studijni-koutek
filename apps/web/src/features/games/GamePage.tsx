// Child route /hra/:topicId/:gameId. The availability check runs again here,
// so a direct link to a hidden or unsuitable game opens nothing.
import { Link, useNavigate, useParams } from "react-router-dom";
import { gameById } from "@sk/practice";
import { saveGame } from "../../data/games";
import { useStudent } from "../library/student";
import { GamePlayer } from "./GamePlayer";
import { topicGames } from "./menu";
import { useHasVoice } from "./voice";

export function GamePage() {
  const { topicId = "", gameId = "" } = useParams();
  const { topics, familyId, studentId, profile } = useStudent();
  const navigate = useNavigate();
  const voice = useHasVoice();
  if (!topics || !profile) return <main className="page muted">Načítám…</main>;
  const topic = topics.find((t) => t.id === topicId);
  const def = gameById(gameId);
  const back = topic ? `/tema/${topic.id}?tab=games` : "/";
  const option = topic && def ? topicGames(topic, { id: studentId, grade: profile.grade, learning: profile.learning }, voice).options.find((o) => o.def.id === def.id) : undefined;
  if (!topic || !def || !option?.state.ok) {
    return (
      <main className="page narrow">
        <h1>Tahle hra teď není k dispozici</h1>
        <p className="muted">Vyber si jinou aktivitu.</p>
        <Link className="btn" to={back}>← Zpět</Link>
      </main>
    );
  }
  const { learning } = topicGames(topic, { id: studentId, grade: profile.grade, learning: profile.learning }, voice);
  return (
    <GamePlayer
      key={`${topic.id}/${def.id}`}
      topic={topic}
      def={def}
      learning={learning}
      grade={profile.grade}
      onFinish={(r) => saveGame(familyId, studentId, topic, def, learning, r)}
      onExit={() => navigate(back)}
    />
  );
}
