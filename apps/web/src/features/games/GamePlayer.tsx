// One game from start to results (ADR-028). The same component serves the child
// (results are saved) and the parent's preview (nothing is written).
import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { buildGame, seededRng, type BadgeDef, type EffectiveLearning, type GameAnswer, type GameDef, type GameRounds, type Select } from "@sk/practice";
import type { Topic } from "../../data/repo";
import { materialOf } from "@sk/practice";
import { useSpeaker } from "./speak";
import { Pexeso } from "./kinds/Pexeso";
import { Pairs } from "./kinds/Pairs";
import { Sort } from "./kinds/Sort";
import { TrueFalse } from "./kinds/TrueFalse";
import { Order } from "./kinds/Order";
import { Choice } from "./kinds/Choice";
import { TypeAnswer } from "./kinds/TypeAnswer";
import { Build } from "./kinds/Build";
import { Fix } from "./kinds/Fix";
import { Explain } from "./kinds/Explain";
import { ImageGame } from "./kinds/ImageGame";
import type { KindProps } from "./kinds/types";

export interface SkillGrowth { skillId: string; title: string; before: number; after: number }

export interface FinishView {
  grown: SkillGrowth[];
  star?: "won" | "had";
  badges: BadgeDef[];
  record: { before: number; now: number } | null;
}

export interface GameResult {
  answers: GameAnswer[];
  extra: number;
  startedAt: Date;
  finishedAt: Date;
  seed: number;
}

// Each game kind is its own component with the same props (new kinds register here).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const KINDS: Record<GameRounds["kind"], ComponentType<KindProps<any>>> = { pexeso: Pexeso, pairs: Pairs, sort: Sort, truefalse: TrueFalse, order: Order, choice: Choice, type: TypeAnswer, build: Build, fix: Fix, explain: Explain, image: ImageGame };

const seedKey = (topicId: string, gameId: string) => `sk.game.${topicId}.${gameId}`;

/** Seed kept for the session, so a refreshed page rebuilds the same game. */
function sessionSeed(topicId: string, gameId: string): number {
  try {
    const v = sessionStorage.getItem(seedKey(topicId, gameId));
    if (v) return Number(v);
    const s = Math.floor(Math.random() * 1e9);
    sessionStorage.setItem(seedKey(topicId, gameId), String(s));
    return s;
  } catch {
    return Math.floor(Math.random() * 1e9);
  }
}

export function GamePlayer(props: {
  familyId: string;
  topic: Topic;
  def: GameDef;
  learning: EffectiveLearning;
  grade: number;
  preview?: boolean;
  /** Save results; resolves with what to show (nothing in preview). */
  onFinish: (r: GameResult) => Promise<FinishView>;
  onExit: () => void;
  /** Home page of the child (the parent's preview has none). */
  onHome?: () => void;
  /** Choice of items by the child's needs (adaptive mix and modes). */
  select?: Select;
  /** Daily challenge: shown on the results. */
  challenge?: boolean;
}) {
  const { familyId, topic, def, learning, grade, preview, onFinish, onExit, onHome, select, challenge } = props;
  const [leaveTo, setLeaveTo] = useState<"back" | "home">("back");
  const young = learning.profile === "objevitel";
  const [seed, setSeed] = useState(() => sessionSeed(topic.id, def.id));
  const rounds = useMemo(() => buildGame(def.id, materialOf(topic, grade), learning, topic.subject, seededRng(seed), select), [def.id, topic, grade, learning, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const [muted, setMuted] = useState(!learning.readAloud);
  const speaker = useSpeaker(muted);
  const answers = useRef<GameAnswer[]>([]);
  const [count, setCount] = useState(0);
  const startedAt = useRef(new Date());
  const [done, setDone] = useState<{ extra: number; info: FinishView | null } | null>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    // Read the first instruction aloud for a beginning reader.
    if (young && learning.readAloud && !muted) speaker.say(`${def.kidTitle ?? def.title}.`, "cs");
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!rounds) {
    return (
      <main className="page narrow">
        <p>Z tohoto tématu se teď tahle hra nedá sestavit.</p>
        <button className="btn" onClick={onExit}>← Zpět</button>
      </main>
    );
  }
  const Kind = KINDS[rounds.kind];
  const total =
    rounds.kind === "pexeso" ? rounds.pairs.length
    : rounds.kind === "pairs" ? rounds.boards.reduce((n, b) => n + b.pairs.length, 0)
    : rounds.kind === "sort" ? rounds.round.items.length
    : rounds.kind === "truefalse" ? rounds.statements.length
    : rounds.kind === "order" ? rounds.sequences.length
    : rounds.tasks.length;

  const finish = (extra = 0) => {
    const r: GameResult = { answers: answers.current, extra, startedAt: startedAt.current, finishedAt: new Date(), seed };
    try {
      sessionStorage.removeItem(seedKey(topic.id, def.id));
    } catch {
      /* ignore */
    }
    setDone({ extra, info: null });
    void onFinish(r).then((info) => setDone({ extra, info }), () => undefined);
  };

  if (done) {
    const first = answers.current.filter((a) => a.first).length;
    const n = answers.current.length;
    const info = done.info;
    const grown = (info?.grown ?? []).filter((g) => g.after > g.before);
    return (
      <main className={`page narrow game-results ${young ? "young" : ""}`}>
        <div className="center-text">
          <div className="game-guide big" aria-hidden="true">{learning.def.guide}</div>
          <h1>{young ? (first >= n - 1 ? "Výborně! 🎉" : "Hotovo! 👏") : "Hotovo"}</h1>
          {rounds.kind === "explain" ? (
            <p>Vysvětlení jsou uložená. Rodič se na ně může podívat.</p>
          ) : def.evidence === "practice" ? (
            <p>{young ? `Všech ${n} dvojic nalezeno!` : `Všech ${n} dvojic nalezeno${done.extra ? `, ${done.extra} tahů navíc` : " bez jediného zbytečného tahu"}.`}</p>
          ) : (
            <p>{young ? `${first} z ${n} hned napoprvé!` : `Napoprvé správně ${first} z ${n}.`}</p>
          )}
          {preview && <p className="muted small">Náhled rodiče: nic se neuložilo a odměny se nepřidělily.</p>}
          {challenge && !preview && info?.star === "won" && <p className="star-won">⭐ {young ? "Máš dnešní hvězdu!" : "Dnešní výzva splněna, hvězda je tvoje."}</p>}
          {challenge && !preview && info?.star === "had" && <p className="muted">Dnešní hvězdu už máš.</p>}
          {info?.record && <p className="record">🏆 Osobní rekord: {info.record.now} % napoprvé (dřív {info.record.before} %).</p>}
          {info?.badges.map((b) => (
            <div key={b.id} className={`badge-new ${young ? "big" : ""}`} role="status">
              <span className="badge-icon" aria-hidden="true">{b.icon}</span>
              <div><strong>Nový odznak: {b.name}</strong><div className="muted small">{b.text}</div></div>
            </div>
          ))}
          {!young && grown.length > 0 && (
            <ul className="grown-list">
              {grown.map((g) => <li key={g.skillId}>🌱 {g.title}: úroveň {g.before} → {g.after}</li>)}
            </ul>
          )}
        </div>
        <div className="stack">
          <button className="btn primary big" onClick={() => { answers.current = []; setCount(0); startedAt.current = new Date(); setDone(null); setSeed(Math.floor(Math.random() * 1e9)); }}>
            {young ? "Hrát znovu" : "Nová hra"}
          </button>
          <button className="btn big" onClick={onExit}>Zpět</button>
          {onHome && <button className="btn big" onClick={onHome}>🏠 Domů</button>}
        </div>
      </main>
    );
  }

  return (
    <main className={`page game ${young ? "young" : ""}`}>
      <header className="topbar">
        <button className="btn small exit-btn" aria-label="Ukončit hru" onClick={() => (count === 0 ? onExit() : (setLeaveTo("back"), setLeaving(true)))}>✕</button>
        <div className="progress-bar" aria-label={`Hotovo ${count} z ${total}`}><span style={{ width: `${(count / Math.max(1, total)) * 100}%` }} /></div>
        <span className="game-guide" aria-hidden="true">{learning.def.guide}</span>
        <button className="btn small ghost" aria-pressed={!muted} aria-label={muted ? "Zapnout předčítání" : "Vypnout zvuk"} onClick={() => setMuted(!muted)}>{muted ? "🔇" : "🔊"}</button>
        {onHome && <button className="btn small exit-btn" aria-label="Domů" onClick={() => (count === 0 ? onHome() : (setLeaveTo("home"), setLeaving(true)))}>🏠</button>}
      </header>
      <h1 className="game-title">{def.icon} {young ? def.kidTitle ?? def.title : def.title}</h1>
      {preview && <p className="muted small center-text">Náhled rodiče – výsledky se neukládají.</p>}
      {leaving && (
        <div className="feedback bad" role="alertdialog" aria-label="Ukončit hru?">
          <p>Opravdu skončit? Rozehraná hra se neuloží.</p>
          <div className="row-wrap">
            <button className="btn" onClick={leaveTo === "home" && onHome ? onHome : onExit}>Skončit</button>
            <button className="btn primary" onClick={() => setLeaving(false)} autoFocus>Hrát dál</button>
          </div>
        </div>
      )}
      <Kind
        key={seed}
        familyId={familyId}
        data={rounds}
        young={young}
        speaker={speaker}
        readAloud={!muted}
        sounds={learning.sounds}
        lang={topic.lang}
        onAnswer={(a: GameAnswer) => {
          answers.current = [...answers.current, a];
          setCount(answers.current.length);
        }}
        onDone={finish}
      />
      {!muted && topic.lang === "en" && speaker.voices.length > 1 && !young && (
        <label className="field small voice-pick">
          <span>Anglický hlas</span>
          <select value={speaker.voiceName} onChange={(e) => speaker.setVoiceName(e.target.value)}>
            <option value="">automaticky</option>
            {speaker.voices.map((v) => <option key={v.name} value={v.name}>{v.name}</option>)}
          </select>
        </label>
      )}
    </main>
  );
}
