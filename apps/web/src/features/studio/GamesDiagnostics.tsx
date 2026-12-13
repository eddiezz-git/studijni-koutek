// Parent diagnostics of games (ADR-028, etapa 5): what the child plays, how it
// goes, where it struggles, and a game to recommend as the daily challenge.
import { useEffect, useMemo, useState } from "react";
import { GAME_BADGES, gameById, type GameStats } from "@sk/practice";
import type { AttemptDoc } from "@sk/schema";
import type { Student } from "../../data/repo";
import { listStudentAttempts, setStudentFocus } from "../../data/studio";
import { loadGameStats } from "../../data/gameStats";
import { addDays } from "@sk/practice";
import { todayIso } from "../../data/rewards";
import { playable, topicGames } from "../games/menu";
import { useHasVoice } from "../games/voice";
import { useStudio } from "./Studio";

const day = (t: unknown) => {
  const d = (t as { toDate?: () => Date })?.toDate?.();
  return d ? todayIso(d) : "";
};
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

export function GamesDiagnostics({ child }: { child: Student }) {
  const { familyId, topics, patchStudent } = useStudio();
  const [attempts, setAttempts] = useState<AttemptDoc[] | null>(null);
  const [stats, setStats] = useState<GameStats | null>(null);
  const [pickTopic, setPickTopic] = useState("");
  const [pickGame, setPickGame] = useState("");
  const [msg, setMsg] = useState("");
  const voice = useHasVoice();

  useEffect(() => {
    setAttempts(null);
    setMsg("");
    listStudentAttempts(familyId, child.id).then((a) => setAttempts(a.filter((x) => x.mode === "game")), () => setAttempts([]));
    loadGameStats(familyId, child.id).then(setStats);
  }, [familyId, child.id]);

  const childTopics = useMemo(() => (topics ?? []).filter((t) => t.status === "approved" && t.studentIds.includes(child.id)), [topics, child.id]);
  const available = useMemo(() => childTopics.map((t) => ({ t, games: playable(topicGames(t, child, voice).options) })), [childTopics, child, voice]);
  const skillTitle = (id: string) => childTopics.flatMap((t) => t.skills ?? []).find((k) => k.id === id)?.title ?? id;

  if (!attempts) return <section className="card"><h2>Diagnostika her</h2><p className="muted">Načítám…</p></section>;

  const byGame = new Map<string, { plays: number; first: number; answers: number; hints: number; last: string }>();
  const bySkill = new Map<string, { first: number; answers: number }>();
  const wrongs = new Map<string, number>();
  for (const a of attempts) {
    const id = a.game?.id ?? "?";
    const g = byGame.get(id) ?? { plays: 0, first: 0, answers: 0, hints: 0, last: "" };
    const scored = a.answers.filter((x) => x.outcome !== "review");
    g.plays++;
    g.first += scored.filter((x) => x.outcome === "correct").length;
    g.answers += scored.length;
    g.hints += a.hintsUsed ?? 0;
    g.last = [g.last, day(a.finishedAt)].sort().pop()!;
    byGame.set(id, g);
    if (a.game?.evidence === "practice") continue;
    for (const x of scored) {
      if (x.skillId) {
        const k = bySkill.get(x.skillId) ?? { first: 0, answers: 0 };
        k.answers++;
        if (x.outcome === "correct") k.first++;
        bySkill.set(x.skillId, k);
      }
      if (x.outcome === "incorrect") wrongs.set(x.prompt, (wrongs.get(x.prompt) ?? 0) + 1);
    }
  }
  const games = [...byGame.entries()].sort((a, b) => b[1].plays - a[1].plays);
  const repeated = [...wrongs.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 8);
  // Trend: share right on the first try per week (last 6 weeks).
  const today = todayIso();
  const weeks = Array.from({ length: 6 }, (_, i) => {
    const to = addDays(today, -7 * i), from = addDays(to, -6);
    const xs = attempts.filter((a) => a.game?.evidence !== "practice" && day(a.finishedAt) >= from && day(a.finishedAt) <= to).flatMap((a) => a.answers.filter((x) => x.outcome !== "review"));
    return { from, n: xs.length, p: pct(xs.filter((x) => x.outcome === "correct").length, xs.length) };
  }).reverse();
  // Recommendation: the weakest skill with enough answers, and a game that trains it.
  const weak = [...bySkill.entries()].filter(([, k]) => k.answers >= 3).sort((a, b) => a[1].first / a[1].answers - b[1].first / b[1].answers)[0];
  const suggestion = (() => {
    if (!weak) return null;
    const topic = childTopics.find((t) => t.skills?.some((k) => k.id === weak[0]));
    const opts = topic ? available.find((x) => x.t.id === topic.id)?.games ?? [] : [];
    const strong = opts.find((o) => o.def.evidence === "strong") ?? opts.find((o) => o.def.evidence === "medium") ?? opts[0];
    return topic && strong ? { topic, game: strong.def, skill: weak[0], rate: pct(weak[1].first, weak[1].answers) } : null;
  })();

  const recommend = async (topicId: string, gameId: string) => {
    const focus = { topicId, mode: "learn" as const, setAt: new Date().toISOString(), gameId };
    try {
      await setStudentFocus(familyId, child.id, focus);
      patchStudent(child.id, { focus });
      setMsg(`Zadáno: ${child.displayName} uvidí „${gameById(gameId)?.title}“ jako Dnešní výzvu.`);
    } catch (e) {
      setMsg(`Nepodařilo se zadat: ${(e as Error).message}`);
    }
  };
  const pickOptions = available.find((x) => x.t.id === pickTopic)?.games ?? [];
  const badges = GAME_BADGES.filter((b) => stats?.badges[b.id]);

  return (
    <section className="card stack games-diag" aria-label="Diagnostika her">
      <h2>Diagnostika her: {child.displayName}</h2>
      <p className="muted small">Dostupné hry: {available.reduce((n, x) => n + x.games.length, 0)} v {available.filter((x) => x.games.length).length} tématech. Výsledky her jsou trénink, ne známka.</p>
      {games.length === 0 ? (
        <p className="muted">Zatím žádná odehraná hra.</p>
      ) : (
        <>
          <h3>Odehrané hry</h3>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Hra</th><th className="num">Hráno</th><th className="num">Napoprvé</th><th className="num">Nápovědy</th><th>Naposledy</th></tr></thead>
              <tbody>
                {games.map(([id, g]) => {
                  const def = gameById(id);
                  return (
                    <tr key={id}>
                      <td>{def?.icon} {def?.title ?? id}{def?.evidence === "practice" ? <span className="muted small"> · procvičení</span> : null}</td>
                      <td className="num">{g.plays}×</td>
                      <td className="num">{def?.evidence === "practice" ? "–" : `${pct(g.first, g.answers)} %`}</td>
                      <td className="num">{g.hints}</td>
                      <td>{g.last}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="small"><strong>Oblíbené:</strong> {games.slice(0, 3).map(([id]) => gameById(id)?.title ?? id).join(", ")}</p>
          {bySkill.size > 0 && (
            <>
              <h3>Procvičované dovednosti</h3>
              <ul className="plain small">
                {[...bySkill.entries()].sort((a, b) => b[1].answers - a[1].answers).map(([id, k]) => <li key={id}>{skillTitle(id)} – {k.answers} úloh, napoprvé {pct(k.first, k.answers)} %</li>)}
              </ul>
            </>
          )}
          {repeated.length > 0 && (
            <>
              <h3>Opakované chyby</h3>
              <ul className="plain small">{repeated.map(([p, n]) => <li key={p}>{p} <span className="muted">({n}×)</span></li>)}</ul>
            </>
          )}
          <h3>Vývoj v čase</h3>
          <div className="trend-bars" aria-label="Úspěšnost napoprvé po týdnech">
            {weeks.map((w) => (
              <div key={w.from} className="trend-bar" title={`${w.from}: ${w.n ? `${w.p} %` : "nehráno"}`}>
                <div className="trend-track"><div className="trend-fill" style={{ height: `${w.n ? Math.max(4, w.p) : 0}%` }} /></div>
                <small>{w.n ? `${w.p} %` : "–"}</small>
              </div>
            ))}
          </div>
        </>
      )}
      {badges.length > 0 && <p className="small"><strong>Odznaky:</strong> {badges.map((b) => `${b.icon} ${b.name}`).join(", ")}</p>}

      <h3>Doporučení dalšího tréninku</h3>
      {suggestion ? (
        <p>
          {skillTitle(suggestion.skill)} jde zatím na {suggestion.rate} % napoprvé. Navrhuji hru <strong>{suggestion.game.title}</strong> z tématu „{suggestion.topic.title}“.{" "}
          <button className="btn small primary" onClick={() => void recommend(suggestion.topic.id, suggestion.game.id)}>Zadat jako Dnešní výzvu</button>
        </p>
      ) : (
        <p className="muted">Až dítě odehraje víc her, navrhnu, co trénovat.</p>
      )}
      <div className="row-wrap">
        <label className="field">
          <span>Téma</span>
          <select value={pickTopic} onChange={(e) => { setPickTopic(e.target.value); setPickGame(""); }}>
            <option value="">Vyber téma</option>
            {available.filter((x) => x.games.length).map((x) => <option key={x.t.id} value={x.t.id}>{x.t.title}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Hra</span>
          <select value={pickGame} onChange={(e) => setPickGame(e.target.value)} disabled={!pickTopic}>
            <option value="">Vyber hru</option>
            {pickOptions.map((o) => <option key={o.def.id} value={o.def.id}>{o.def.title}</option>)}
          </select>
        </label>
        <button className="btn" disabled={!pickTopic || !pickGame} onClick={() => void recommend(pickTopic, pickGame)}>Doporučit dítěti</button>
      </div>
      {msg && <p className={msg.startsWith("Zadáno") ? "ok" : "error"} role="status">{msg}</p>}
    </section>
  );
}
