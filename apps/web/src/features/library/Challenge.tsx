// "Dnešní výzva", daily stars and the forest collection (ADR-017).
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { AttemptDoc, CollectionDoc, DailyDoc, ProgressDoc } from "@sk/schema";
import { STARS_PER_ANIMAL, listCollection, listDaily, pickAnimal, todayIso, totalStars } from "../../data/rewards";
import { listGrades, type Grade } from "../../data/school";
import { Modal } from "../../ui/Modal";
import { QUESTIONS, outOf, plural } from "../../ui/plural";
import { subjectMeta } from "../../ui/subjects";
import { activeFocus, inDaysText, mistakesIn, type Recommendation } from "./recommend";
import { useStudent } from "./student";
import { TEXT } from "../../ui/skin";

export const STARS: [string, string, string] = ["hvězda", "hvězdy", "hvězd"];

export interface RewardData {
  daily: DailyDoc[];
  collection: CollectionDoc[];
  grades: Grade[];
  reload: () => void;
}

export function useRewards(): RewardData {
  const { familyId, studentId, profile } = useStudent();
  const [daily, setDaily] = useState<DailyDoc[]>([]);
  const [collection, setCollection] = useState<CollectionDoc[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [tick, setTick] = useState(0);
  const showAll = profile?.showGrades === true;
  useEffect(() => {
    listDaily(familyId, studentId).then(setDaily);
    listCollection(familyId, studentId).then(setCollection);
    listGrades(familyId, studentId, !showAll).then(setGrades, () => setGrades([]));
  }, [familyId, studentId, showAll, tick]);
  return { daily, collection, grades, reload: () => setTick((t) => t + 1) };
}

/** Questions in a normal daily challenge. */
export function challengeSize(rec: Recommendation, young: boolean): number {
  const n = rec.byParent || young ? 3 : 5;
  return Math.max(1, Math.min(n, rec.topic.questions.length));
}

export function DailyChallenge({ rec, progress, attempts, rewards }: { rec: Recommendation | null; progress: Record<string, ProgressDoc>; attempts: AttemptDoc[]; rewards: RewardData }) {
  const { young, profile, skin } = useStudent();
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
  if (!rec) return null;

  const m = subjectMeta(rec.topic.subject);
  const mistakes = Math.min(mistakesIn(rec.topic, progress[rec.topic.id]), 5);
  const repeat = rec.mode === "mistakes" && mistakes > 0;
  const n = repeat ? mistakes : challengeSize(rec, young);
  const focus = activeFocus(profile?.focus);
  const grade = rec.byParent && focus?.gradeId ? rewards.grades.find((g) => g.id === focus.gradeId) : undefined;
  const since = rec.byParent && focus ? Date.parse(focus.setAt) : null;
  const after = since === null ? undefined : attempts.filter((a) => a.topicId === rec.topic.id && toMs(a.finishedAt) > since).sort((a, b) => toMs(b.finishedAt) - toMs(a.finishedAt))[0];
  const to = repeat ? `/tema/${rec.topic.id}/kviz/mistakes?vyzva=1&n=${n}` : `/tema/${rec.topic.id}/kviz/learn?vyzva=1&n=${n}`;

  return (
    <section className={`recommend card tone-${m.tone}`} aria-label="Dnešní výzva">
      <div className="recommend-text">
        <span className="eyebrow">{tx.challenge}{rec.byParent ? " · připravil rodič" : ""}</span>
        <h2><span aria-hidden="true">{m.icon} </span>{rec.topic.title}</h2>
        {grade ? (
          <p>{gradeReason(grade, rec.topic.title)}</p>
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
        <Link className="btn primary big" to={to}>{repeat ? `🔁 Zopakovat ${plural(n, QUESTIONS)}` : `▶️ Procvičit ${plural(n, QUESTIONS)}`}</Link>
        <Link className="btn" to={`/tema/${rec.topic.id}`}>Otevřít téma</Link>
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
