import { useMemo, useState } from "react";
import { isDue, isMastered, reviewCard, shuffle } from "@sk/practice";
import type { ProgressDoc } from "@sk/schema";
import { saveProgress, type Topic } from "../../data/repo";
import { SpeakButton } from "../../ui/SpeakButton";
import { useStudent } from "../library/student";

export function Flashcards({ topic, progress, onProgress }: { topic: Topic; progress: ProgressDoc | null; onProgress: (p: ProgressDoc) => void }) {
  const { familyId, studentId, young } = useStudent();
  const [onlyDue, setOnlyDue] = useState(true);
  const now = new Date();
  const deck = useMemo(() => {
    const cards = topic.flashcards.filter((c) => !onlyDue || isDue(progress?.cards?.[c.id], now));
    return shuffle(cards.length ? cards : topic.flashcards, Math.random);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topic.id, onlyDue]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const mastered = topic.flashcards.filter((c) => isMastered(progress?.cards?.[c.id])).length;

  const card = deck[index];
  const answer = (knewIt: boolean) => {
    if (!card) return;
    const cards = { ...(progress?.cards ?? {}) };
    cards[card.id] = reviewCard(cards[card.id] ?? { box: 1 }, knewIt, new Date());
    const next: ProgressDoc = {
      studentId,
      questions: progress?.questions ?? {},
      lastQuizIds: progress?.lastQuizIds ?? [],
      ...progress,
      cards,
      updatedAt: new Date().toISOString(),
    };
    onProgress(next);
    void saveProgress(familyId, studentId, topic.id, next).catch(() => undefined);
    setFlipped(false);
    setIndex(index + 1);
  };

  return (
    <div className="stack">
      <p className="muted">
        Umím {mastered} z {topic.flashcards.length} {topic.flashcards.length === 1 ? "kartičky" : "kartiček"}
        {!young && (
          <label className="inline-check">
            <input type="checkbox" checked={onlyDue} onChange={(e) => { setOnlyDue(e.target.checked); setIndex(0); }} /> jen k opakování
          </label>
        )}
      </p>
      {card ? (
        <>
          <button className={`flashcard ${flipped ? "flipped" : ""}`} onClick={() => setFlipped(!flipped)} aria-live="polite">
            <span className="face">{flipped ? card.back : card.front}</span>
            <span className="hint muted">{flipped ? "" : "Klepni pro otočení"}</span>
          </button>
          <div className="row centered">
            <SpeakButton text={flipped ? card.back : card.front} lang={flipped ? card.backLang ?? topic.lang : topic.lang} large={young} />
          </div>
          {flipped && (
            <div className="row">
              <button className="btn big" onClick={() => answer(false)}>Ještě neumím</button>
              <button className="btn primary big" onClick={() => answer(true)}>Umím</button>
            </div>
          )}
          <p className="muted center-text">{index + 1} / {deck.length}</p>
        </>
      ) : (
        <div className="card center-text stack">
          <p className="big-emoji">🎉</p>
          <p>Hotovo! Prošel/a jsi všechny kartičky.</p>
          <button className="btn" onClick={() => setIndex(0)}>Znovu</button>
        </div>
      )}
    </div>
  );
}
