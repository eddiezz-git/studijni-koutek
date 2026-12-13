// "Dnešní výzva", daily stars and the forest collection (ADR-017).
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { AttemptDoc, CollectionDoc, DailyDoc, ProgressDoc } from "@sk/schema";
import { STARS_PER_ANIMAL, listCollection, listDaily, pickAnimal, todayIso, totalStars } from "../../data/rewards";
import { listGrades, type Grade } from "../../data/school";
import { listSkills } from "../../data/skills";
import { composeChallenge, reasonText, seededRng, type PlanQuestion, type SkillView } from "@sk/practice";
import type { SkillDoc } from "@sk/schema";
import { Modal } from "../../ui/Modal";
import { QUESTIONS, outOf, plural } from "../../ui/plural";
import { subjectMeta } from "../../ui/subjects";
import { activeFocus, inDaysText, mistakesIn, type Recommendation } from "./recommend";
import { useStudent } from "./student";
import { useNavigate } from "react-router-dom";
import { activeMathChallenge, type MathChallenge } from "../../data/math";
import { defaultSettings, type MathCategory, type MathMode } from "@sk/practice";
import { startRun } from "../math/MathHome";
import { guideLine } from "../../ui/guide";
import { vocative } from "../../ui/subjects";
import { plantIcon, plantsOf } from "./Garden";
import { TEXT } from "../../ui/skin";
import { gameChallengeText, type GameDef } from "@sk/practice";
import { playable, topicGames } from "../games/menu";
import { useHasVoice } from "../games/voice";

/** Games a beginning reader gets as an automatic daily challenge (rotating by day). */
const YOUNG_CHALLENGE_GAMES = ["pexeso-obrazky", "dvojice", "poslech", "obrazky", "slovicka", "pismena", "slabiky", "pocitani-obrazku", "scitani-20", "trideni-jednoduche", "seradit"];

export const STARS: [string, string, string] = ["hvězda", "hvězdy", "hvězd"];

export interface RewardData {
  daily: DailyDoc[];
  collection: CollectionDoc[];
  grades: Grade[];
  skills: SkillDoc[];
  reload: () => void;
}

export function useRewards(): RewardData {
  const { familyId, studentId, profile } = useStudent();
  const [daily, setDaily] = useState<DailyDoc[]>([]);
  const [collection, setCollection] = useState<CollectionDoc[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [skills, setSkills] = useState<SkillDoc[]>([]);
  const [tick, setTick] = useState(0);
  const showAll = profile?.showGrades === true;
  useEffect(() => {
    listDaily(familyId, studentId).then(setDaily);
    listCollection(familyId, studentId).then(setCollection);
    listGrades(familyId, studentId, !showAll).then(setGrades, () => setGrades([]));
    listSkills(familyId, studentId).then(setSkills);
  }, [familyId, studentId, showAll, tick]);
  return { daily, collection, grades, skills, reload: () => setTick((t) => t + 1) };
}

/** Questions in a normal daily challenge. */
export function challengeSize(rec: Recommendation, young: boolean): number {
  const n = rec.byParent || young ? 3 : 5;
  return Math.max(1, Math.min(n, rec.topic.questions.length));
}

export function DailyChallenge({ rec, progress, attempts, rewards }: { rec: Recommendation | null; progress: Record<string, ProgressDoc>; attempts: AttemptDoc[]; rewards: RewardData }) {
  const { young, profile, skin, studentId } = useStudent();
  const voice = useHasVoice();
  const tx = TEXT[skin];
  const today = rewards.daily.find((d) => d.date === todayIso());
  const todays = today ? attempts.find((a) => a.id === today.attemptId) : undefined;
  if (today)
    return (
      <section className="recommend card done" aria-label="Dnešní výzva">
        <div className="recommend-text">
          <span className="eyebrow">{tx.challenge}</span>
          <h2>{tx.doneTitle}</h2>
          {todays && <p className="progress-note">Dnes máš {outOf(todays.score.correct, todays.score.total)} správně.</p>}
          <p className="muted">Dnešní hvězdu máš. Další výzva bude zítra.</p>
        </div>
        <div className="recommend-actions">
          {rec && <Link className="btn" to={`/tema/${rec.topic.id}?tab=practice`}>Chci ještě procvičovat</Link>}
        </div>
      </section>
    );
  // Parent's math challenge has priority (ADR-023); it gives the daily star like any challenge.
  const mcActive = activeMathChallenge(profile?.mathChallenge);
  // Done once: a daily star from the math warm-up after the challenge was set.
  const mc = mcActive && !rewards.daily.some((d) => d.topicId === "matematicka-rozcvicka" && d.date >= mcActive.setAt.slice(0, 10)) ? mcActive : null;
  if (mc) return <MathChallengeCard c={mc} />;
  if (!rec) return null;
  // A game as the challenge (ADR-028): recommended by the parent, or automatically for a beginning reader.
  const gameFocus = activeFocus(profile?.focus);
  if (profile) {
    const options = playable(topicGames(rec.topic, { id: studentId, grade: profile.grade, learning: profile.learning }, voice).options);
    const byParent = rec.byParent && gameFocus?.gameId ? options.find((o) => o.def.id === gameFocus.gameId)?.def : undefined;
    const auto = !rec.byParent && young ? (() => {
      const fit = YOUNG_CHALLENGE_GAMES.map((id) => options.find((o) => o.def.id === id)?.def).filter((d): d is GameDef => !!d);
      const day = Math.floor(Date.now() / 86_400_000);
      return fit.length ? fit[day % fit.length] : undefined;
    })() : undefined;
    const game = byParent ?? auto;
    if (game) return <GameChallengeCard rec={rec} game={game} byParent={!!byParent} />;
  }

  const m = subjectMeta(rec.topic.subject);
  const mistakes = Math.min(mistakesIn(rec.topic, progress[rec.topic.id]), 5);
  const repeat = rec.mode === "mistakes" && mistakes > 0;
  const n = repeat ? mistakes : challengeSize(rec, young);
  const focus = activeFocus(profile?.focus);
  const grade = rec.byParent && focus?.gradeId ? rewards.grades.find((g) => g.id === focus.gradeId) : undefined;
  const since = rec.byParent && focus ? Date.parse(focus.setAt) : null;
  const after = since === null ? undefined : attempts.filter((a) => a.topicId === rec.topic.id && toMs(a.finishedAt) > since).sort((a, b) => toMs(b.finishedAt) - toMs(a.finishedAt))[0];
  // Adaptive composition inside the topic (ADR-020): warm-up, current work, problem skills, review.
  const lastActive = attempts.reduce<string | null>((m, a) => { const t = toMs(a.finishedAt); const d = t ? todayIso(new Date(t)) : null; return d && (!m || d > m) ? d : m; }, null);
  // Same plan on every render today (seed from topic and day), new mix tomorrow. No hook: this runs after early returns.
  const plan = repeat ? null : (() => {
    const views = new Map<string, SkillView>(rewards.skills.map((k) => [k.skillId, { id: k.skillId, title: k.title, events: k.events, level: k.level, peak: k.peak }]));
    for (const k of rec.topic.skills ?? []) if (!views.has(k.id)) views.set(k.id, { id: k.id, title: k.title, events: [], level: 0, peak: 0 });
    const seed = [...`${rec.topic.id}${todayIso()}`].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);
    // Parent's targeted practice of one skill (ADR-022): only that skill's questions, if there are any.
    const all = rec.topic.questions as unknown as PlanQuestion[];
    const target = rec.byParent && focus?.skillId ? all.filter((q) => q.skillId === focus.skillId) : [];
    return composeChallenge(target.length ? target : all, views, {
      size: target.length ? Math.min(3, target.length) : n, today: todayIso(), examInDays: rec.examInDays, byParent: rec.byParent, lastActive,
      recentlyAsked: new Set(progress[rec.topic.id]?.lastQuizIds ?? []), rng: seededRng(seed),
    });
  })();
  const count = plan ? plan.questionIds.length : n;
  const to = repeat ? `/tema/${rec.topic.id}/kviz/mistakes?vyzva=1&n=${n}` : `/tema/${rec.topic.id}/kviz/learn?vyzva=1&n=${count}&plan=${plan!.questionIds.join(",")}`;

  return (
    <section className={`recommend card tone-${m.tone}`} aria-label="Dnešní výzva">
      <div className="recommend-text">
        <span className="eyebrow">{tx.challenge}{rec.byParent ? " · připravil rodič" : ""}</span>
        <h2><span aria-hidden="true">{m.icon} </span>{rec.topic.title}</h2>
        {grade ? (
          <p>{gradeReason(grade, rec.topic.title)}</p>
        ) : rec.byParent && focus?.skillId ? (
          <p>Rodič ti připravil krátký trénink: {rec.topic.skills?.find((k) => k.id === focus.skillId)?.title ?? "vybraná dovednost"}.</p>
        ) : plan && plan.reason.kind !== "practice" && plan.reason.kind !== "parent" ? (
          <p>{reasonText(plan.reason)}</p>
        ) : (
          <p className="muted">
            {m.label}
            {rec.examInDays !== null && <> · písemka {inDaysText(rec.examInDays)}</>}
            {repeat && <> · {plural(mistakes, QUESTIONS)} k zopakování</>}
          </p>
        )}
        {after && <p className="progress-note">Naposledy máš {outOf(after.score.correct, after.score.total)} správně.</p>}
      </div>
      <div className="recommend-actions">
        <Link className="btn primary big" to={to}>{repeat ? `🔁 Zopakovat ${plural(n, QUESTIONS)}` : `▶️ Procvičit ${plural(count, QUESTIONS)}`}</Link>
        <Link className="btn" to={`/tema/${rec.topic.id}`}>Otevřít téma</Link>
      </div>
    </section>
  );
}

function GameChallengeCard({ rec, game, byParent }: { rec: Recommendation; game: GameDef; byParent: boolean }) {
  const { young, profile, skin } = useStudent();
  const tx = TEXT[skin];
  const m = subjectMeta(rec.topic.subject);
  const learning = profile?.learning;
  const prof = learning?.profile ?? (young ? "objevitel" : "badatel");
  const title = young ? game.kidTitle ?? game.title : game.title;
  const text = gameChallengeText({ profile: prof, guide: prof === "objevitel" ? "🐰" : "🦊", gameTitle: title, topicTitle: rec.topic.title, subject: rec.topic.subject, examInDays: rec.examInDays, count: 0 });
  return (
    <section className={`recommend card tone-${m.tone}`} aria-label="Dnešní výzva">
      <div className="recommend-text">
        <span className="eyebrow">{tx.challenge}{byParent ? " · připravil rodič" : ""}</span>
        <h2><span aria-hidden="true">{game.icon} </span>{title}</h2>
        <p>{text}</p>
      </div>
      <div className="recommend-actions">
        <Link className="btn primary big" to={`/hra/${rec.topic.id}/${game.id}?vyzva=1`}>▶️ {young ? "Hrát" : "Začít hru"}</Link>
        <Link className="btn" to={`/tema/${rec.topic.id}?tab=games`}>Další hry</Link>
      </div>
    </section>
  );
}


/** "Z poslední písemky o lese máš 4. Pojď si to zkusit znovu." — neutral, no judgement of the mark. */
export function gradeReason(g: Pick<Grade, "mark" | "title">, topicTitle: string): string {
  const about = topicTitle.replace(/\p{Extended_Pictographic}/gu, "").trim();
  return `Z písemky „${g.title || about}“ máš ${g.mark}. Pojď si to zkusit znovu.`;
}

function toMs(t: unknown): number {
  const d = (t as { toDate?: () => Date })?.toDate?.() ?? (t instanceof Date ? t : null);
  return d ? d.getTime() : 0;
}

/** Stars and the forest: one animal for every 5 stars, the child picks it. */
export function Forest({ attempts, rewards }: { attempts: AttemptDoc[]; rewards: RewardData }) {
  const { familyId, studentId, skin } = useStudent();
  const tx = TEXT[skin];
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const { total } = totalStars(attempts, rewards.daily);
  const earned = Math.floor(total / STARS_PER_ANIMAL);
  const picked = rewards.collection.length;
  const canPick = earned > picked;
  const left = STARS_PER_ANIMAL - (total % STARS_PER_ANIMAL);
  const rowStart = Math.floor(picked / 5) * 5;
  const row = Array.from({ length: 5 }, (_, i) => rewards.collection[rowStart + i]);

  const choose = async (animal: string) => {
    setBusy(true);
    await pickAnimal(familyId, studentId, picked + 1, animal); // slot is create-only: a second device just reloads
    setBusy(false);
    setPicking(false);
    rewards.reload();
  };

  return (
    <section className="forest card" aria-label={tx.forest}>
      <div className="row-between">
        <h2 className="section-title">{tx.forest}</h2>
        <span className="stars-total">{total} ⭐</span>
      </div>
      <div className="forest-row">
        {row.map((c, i) => <span key={i} className={`forest-slot${c ? " filled" : ""}`}>{c ? c.animal : tx.forestEmpty}</span>)}
      </div>
      {canPick ? (
        <button className="btn primary" onClick={() => setPicking(true)}>{tx.pick}</button>
      ) : (
        <p className="muted">{tx.leftToPick(plural(left, STARS))}</p>
      )}
      {picked >= 5 && <p className="muted small">{tx.collected(picked)}</p>}
      {picking && (
        <Modal title={tx.pickTitle} onClose={() => setPicking(false)}>
          <div className="animal-grid">
            {tx.animals.map((a) => (
              <button key={a} className="animal-pick" disabled={busy} onClick={() => void choose(a)} aria-label={`Vybrat ${a}`}>{a}</button>
            ))}
          </div>
        </Modal>
      )}
    </section>
  );
}

/** Animal guide greeting under the title (only when the child picked a guide). */
export function GuideHello({ attempts, rewards }: { attempts: AttemptDoc[]; rewards: RewardData }) {
  const { profile, displayName } = useStudent();
  const g = profile?.guide;
  if (!g || g === "none") return null;
  const last = attempts.reduce((m, a) => Math.max(m, toMs(a.finishedAt)), 0);
  const away = last > 0 && Date.now() - last > 4 * 86_400_000;
  const done = rewards.daily.some((d) => d.date === todayIso());
  const name = vocative(displayName);
  const seed = new Date().getDate();
  const text = away ? guideLine({ kind: "back", name }, seed) : guideLine({ kind: "hello", name, ...(done ? {} : { challenge: "Dnes nás čeká krátká výzva." }) }, seed);
  return <p className="guide-hello"><span className="guide-face" aria-hidden="true">{g}</span><span className="guide-bubble">{text}</span></p>;
}

/** Small link to the garden with a count of plants that would like watering. */
export function GardenTeaser({ rewards }: { rewards: RewardData }) {
  const { topics } = useStudent();
  const plants = plantsOf(topics ?? [], rewards.skills, todayIso());
  if (plants.length === 0) return null;
  const thirsty = plants.filter((p) => p.need === "problem" || p.need === "due").length;
  const grown = plants.filter((p) => (p.doc?.peak ?? 0) >= 3).length;
  return (
    <Link to="/zahrada" className="garden-teaser card">
      <span className="garden-teaser-icons" aria-hidden="true">{[...plants].sort((x, y) => (y.doc?.peak ?? 0) - (x.doc?.peak ?? 0)).slice(0, 6).map((p) => plantIcon(p.subject, p.doc?.peak ?? 0)).join(" ")}</span>
      <span><b>Moje zahrada znalostí</b><br /><span className="muted small">{plants.length} {plants.length === 1 ? "rostlinka" : plants.length < 5 ? "rostlinky" : "rostlinek"}{grown ? `, ${grown} už ${grown === 1 ? "vyrostla" : grown < 5 ? "vyrostly" : "vyrostlo"}` : ""}{thirsty ? ` · 💧 ${thirsty} potřebuje zalít` : ""}</span></span>
    </Link>
  );
}

function MathChallengeCard({ c }: { c: MathChallenge }) {
  const navigate = useNavigate();
  const { profile, young } = useStudent();
  const start = () => {
    const base = defaultSettings(profile?.grade ?? (young ? 1 : 4));
    startRun(navigate, { settings: { ...base, categories: c.categories as MathCategory[], tables: c.tables, count: c.count, formats: young ? ["choice"] : ["result"] }, mode: (c.mode as MathMode) || "practice", challenge: true });
  };
  return (
    <section className="recommend card tone-blue" aria-label="Dnešní výzva">
      <div className="recommend-text">
        <span className="eyebrow">Dnešní výzva · připravil rodič</span>
        <h2><span aria-hidden="true">🧮 </span>Matematická rozcvička</h2>
        <p>{c.label}</p>
      </div>
      <div className="recommend-actions">
        <button className="btn primary big" onClick={start}>▶️ Začít · {c.count} příkladů</button>
      </div>
    </section>
  );
}

/** Home card of the math warm-up: recommended training and own settings (ADR-023). */
export function MathCard() {
  const navigate = useNavigate();
  const { profile, young, studentId } = useStudent();
  const quick = () => {
    let s = defaultSettings(profile?.grade ?? (young ? 1 : 4));
    try { const v = localStorage.getItem(`sk.math.${studentId}`); if (v) s = JSON.parse(v); } catch { /* ignore */ }
    startRun(navigate, { settings: { ...s, count: young ? 5 : 10 }, mode: "smart" });
  };
  return (
    <section className="math-card card" aria-label="Matematická rozcvička">
      <div><h2 className="section-title">🧮 Matematická rozcvička</h2><p className="muted small">Násobilka, dělení a další příklady. Vždy nové.</p></div>
      <div className="row-tight wrap">
        <button className="btn primary" onClick={quick}>▶️ Doporučený trénink</button>
        <button className="btn" onClick={() => navigate("/rozcvicka")}>Nastavit</button>
      </div>
    </section>
  );
}
