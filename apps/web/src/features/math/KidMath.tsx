// Counting for a beginning pupil (ADR-030): pictures of objects together with
// digits, every task read aloud, no times tables. Replaces Matematická rozcvička
// on the home page and at /rozcvicka for the Objevitel profile.
import { useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { KID_MATH_SKILLS, countingTasks, effectiveLearning, seededRng, shuffle, sumTasks, type ChoiceTask, type GameAnswer } from "@sk/practice";
import type { StudentDoc } from "@sk/schema";
import type { Topic } from "../../data/repo";
import { toAttemptAnswers } from "../../data/games";
import { recordGameStats } from "../../data/gameStats";
import { updateSkills } from "../../data/skills";
import { todayIso } from "../../data/rewards";
import { useStudent } from "../library/student";
import { StudentShell } from "../library/StudentShell";
import { Choice } from "../games/kinds/Choice";
import { useSpeaker } from "../games/speak";

/** Beginning pupil: Objevitel profile (by grade or set by the parent). */
export const isBeginner = (p: Pick<StudentDoc, "grade" | "learning"> | null | undefined) => !!p && effectiveLearning(p.grade, p.learning).profile === "objevitel";

const KINDS = {
  obrazky: { icon: "🍎", title: "Počítej obrázky", text: "Kolik jich je? Kde je víc?", game: "pocitani-obrazku" },
  scitani: { icon: "➕", title: "Přidej a uber", text: "Sčítání a odčítání s obrázky", game: "scitani-20" },
  mix: { icon: "🎲", title: "Trochu od všeho", text: "Počítání i sčítání", game: "pocitani-obrazku" },
} as const;
type Kind = keyof typeof KINDS;

/** Home card of a beginning pupil instead of the times-tables warm-up. */
export function KidMathCard() {
  return (
    <section className="math-card card kid-math-card" aria-label="Počítání">
      <div><h2 className="section-title">🍎 Počítání</h2></div>
      <div className="kid-math-tiles">
        {(Object.keys(KINDS) as Kind[]).map((k) => (
          <Link key={k} className="game-tile" to={`/pocitani/${k}`}>
            <span className="game-icon" aria-hidden="true">{KINDS[k].icon}</span>
            <span className="game-name">{KINDS[k].title}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/** /rozcvicka for a beginning pupil. */
export function KidMathHome() {
  return (
    <StudentShell>
      <main className="page">
        <h1>🍎 Počítání</h1>
        <KidMathCard />
      </main>
    </StudentShell>
  );
}

// Topic of the warm-up for the skills (no document; results go to skills and game stats).
const WARMUP = { id: "matematicka-rozcvicka", title: "Počítání", subject: "matematika", grade: 1, lang: "cs", difficulty: 1, skills: [], notes: [], flashcards: [], questions: [] } as unknown as Topic;

export function KidMathSession() {
  const { kind: k = "obrazky" } = useParams();
  const kind: Kind = k in KINDS ? (k as Kind) : "obrazky";
  const { familyId, studentId, profile } = useStudent();
  const navigate = useNavigate();
  const learning = effectiveLearning(profile?.grade ?? 1, profile?.learning);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const tasks = useMemo<ChoiceTask[]>(() => {
    const rng = seededRng(seed);
    const n = learning.tasks;
    const level = learning.level("matematika");
    const choices = learning.def.choices.max;
    if (kind === "obrazky") return countingTasks(n, choices, level, rng);
    if (kind === "scitani") return sumTasks(n, choices, level, rng);
    return shuffle([...countingTasks(Math.ceil(n / 2), choices, level, rng), ...sumTasks(Math.floor(n / 2), choices, level, rng)], rng);
  }, [seed, kind]); // eslint-disable-line react-hooks/exhaustive-deps
  const [muted, setMuted] = useState(!learning.readAloud);
  const speaker = useSpeaker(muted);
  const answers = useRef<GameAnswer[]>([]);
  const [count, setCount] = useState(0);
  const [done, setDone] = useState(false);

  const finish = () => {
    setDone(true);
    const list = answers.current;
    const now = new Date();
    const byGame = (g: string) => list.filter((a) => (g === "scitani-20" ? /^(add|sub|bond)-/.test(a.key) : !/^(add|sub|bond)-/.test(a.key)));
    for (const g of ["pocitani-obrazku", "scitani-20"]) {
      const part = byGame(g);
      if (!part.length) continue;
      const id = crypto.randomUUID();
      void updateSkills(familyId, studentId, WARMUP, toAttemptAnswers(g, part), id, now, KID_MATH_SKILLS).catch(() => undefined);
      void recordGameStats(familyId, studentId, { gameId: g, subject: "matematika", answers: part, mastered: [], profile: learning.profile, today: todayIso(now) }).catch(() => undefined);
    }
  };

  if (done) {
    const first = answers.current.filter((a) => a.first).length;
    return (
      <main className="page narrow game-results young">
        <div className="center-text">
          <div className="game-guide big" aria-hidden="true">🐰</div>
          <h1>{first >= answers.current.length - 1 ? "Výborně! 🎉" : "Hotovo! 👏"}</h1>
          <p>{first} z {answers.current.length} hned napoprvé!</p>
        </div>
        <div className="stack">
          <button className="btn primary big" onClick={() => { answers.current = []; setCount(0); setDone(false); setSeed(Math.floor(Math.random() * 1e9)); }}>Hrát znovu</button>
          <button className="btn big" onClick={() => navigate("/")}>🏠 Domů</button>
        </div>
      </main>
    );
  }

  return (
    <main className="page game young kid-math">
      <header className="topbar">
        <button className="btn small exit-btn" aria-label="Domů" onClick={() => navigate("/")}>🏠</button>
        <div className="progress-bar" aria-label={`Hotovo ${count} z ${tasks.length}`}><span style={{ width: `${(count / Math.max(1, tasks.length)) * 100}%` }} /></div>
        <span className="game-guide" aria-hidden="true">🐰</span>
        <button className="btn small ghost" aria-pressed={!muted} aria-label={muted ? "Zapnout předčítání" : "Vypnout zvuk"} onClick={() => setMuted(!muted)}>{muted ? "🔇" : "🔊"}</button>
      </header>
      <h1 className="game-title">{KINDS[kind].icon} {KINDS[kind].title}</h1>
      <Choice
        key={seed}
        data={{ tasks }}
        young
        speaker={speaker}
        readAloud={!muted}
        sounds={learning.sounds}
        lang="cs"
        familyId={familyId}
        onAnswer={(a) => {
          answers.current = [...answers.current, a];
          setCount(answers.current.length);
        }}
        onDone={finish}
      />
    </main>
  );
}
