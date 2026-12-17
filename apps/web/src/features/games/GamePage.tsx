// Child route /hra/:topicId/:gameId. The availability check runs again here,
// so a direct link to a hidden or unsuitable game opens nothing.
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { GAME_MODES, defaultSettings, gameById, itemState, mixItems, seededRng, type GameMode, type Select, type SkillView } from "@sk/practice";
import type { SkillDoc } from "@sk/schema";
import { listSkills } from "../../data/skills";
import { todayIso } from "../../data/rewards";
import { startRun } from "../math/MathHome";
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
  const [params] = useSearchParams();
  const mode = (GAME_MODES.some((m) => m.id === params.get("rezim")) ? params.get("rezim") : "doporuceno") as GameMode;
  const challenge = params.get("vyzva") === "1";
  const [skills, setSkills] = useState<SkillDoc[] | null>(null);
  useEffect(() => {
    listSkills(familyId, studentId).then(setSkills, () => setSkills([]));
  }, [familyId, studentId]);
  // Adaptive choice (40/30/20/10 by default) from the child's own skills.
  const select = useMemo<Select | undefined>(() => {
    if (!skills) return undefined;
    const views = new Map<string, SkillView>(skills.map((k) => [k.skillId, { id: k.skillId, title: k.title, events: k.events, level: k.level, peak: k.peak }]));
    const today = todayIso();
    const rng = seededRng([...`${topicId}${gameId}${today}`].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 11));
    return (items, n) => mixItems(items, n, mode, (x) => itemState(x.key, x.skillId, views, today), rng);
  }, [skills, mode, topicId, gameId]);
  const def0 = gameById(gameId);
  const topic0 = topics?.find((t) => t.id === topicId);
  const linkOk = !!(def0?.link && topic0 && profile && topicGames(topic0, { id: studentId, grade: profile.grade, learning: profile.learning }, voice).options.find((o) => o.def.id === def0.id)?.state.ok);
  useEffect(() => {
    // Times tables live in Matematická rozcvička (ADR-023): the game opens a smart training there.
    if (linkOk && profile) startRun(navigate, { settings: { ...defaultSettings(profile.grade), categories: ["mala-nasobilka", "deleni-male"] }, mode: "smart" });
  }, [linkOk]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!topics || !profile || !skills) return <main className="page muted">Načítám…</main>;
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
  if (def.link) return <main className="page muted">Otevírám Matematickou rozcvičku…</main>;
  const { learning } = topicGames(topic, { id: studentId, grade: profile.grade, learning: profile.learning }, voice);
  return (
    <GamePlayer
      key={`${topic.id}/${def.id}`}
      familyId={familyId}
      topic={topic}
      def={def}
      learning={learning}
      grade={profile.grade}
      select={select}
      challenge={challenge}
      onFinish={(r) => saveGame(familyId, studentId, topic, def, learning, r, challenge)}
      onExit={() => navigate(back)}
      onHome={() => navigate("/")}
    />
  );
}
