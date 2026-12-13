import { useState } from "react";
import type { PairMat, PairsBoard } from "@sk/practice";
import { sfx } from "../sfx";
import { pause, type KindProps } from "./types";

/** Matching pairs by tapping: left item, then its partner on the right (no dragging). */
export function Pairs({ data, young, speaker, readAloud, sounds, lang, onAnswer, onDone }: KindProps<{ boards: PairsBoard[]; pictures: boolean }>) {
  const [board, setBoard] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [wrong, setWrong] = useState<string | null>(null);
  const [tries, setTries] = useState<Record<string, number>>({});
  const b = data.boards[board]!;
  // Picture pairs: picture on the left, the word on the right; otherwise term ↔ counterpart.
  const left = (p: PairMat) => (data.pictures && p.emoji ? { pic: p.emoji, text: "" } : { pic: "", text: p.a });
  const right = (p: PairMat) => (data.pictures && p.emoji ? p.a : p.b);
  const rightLang = (p: PairMat) => (data.pictures && p.emoji ? p.aLang ?? lang : p.bLang ?? "cs");

  const choose = (p: PairMat) => {
    if (!sel || done.has(p.key)) return;
    if (readAloud) speaker.say(right(p), rightLang(p));
    const target = b.pairs.find((x) => x.key === sel)!;
    const t = (tries[sel] ?? 0) + 1;
    if (p.key === sel) {
      sfx("ok", sounds);
      onAnswer({ key: target.key, ...(target.skillId ? { skillId: target.skillId } : {}), prompt: target.a, response: right(p), expected: right(target), first: t === 1, tries: t, hint: 0 });
      const next = new Set([...done, sel]);
      setDone(next);
      setSel(null);
      if (b.pairs.every((x) => next.has(x.key))) {
        setTimeout(() => {
          if (board + 1 < data.boards.length) {
            setBoard(board + 1);
            setDone(new Set());
            setTries({});
          } else {
            sfx("done", sounds);
            onDone();
          }
        }, pause(600));
      }
    } else {
      sfx("bad", sounds);
      setTries({ ...tries, [sel]: t });
      setWrong(p.key);
      setTimeout(() => setWrong(null), pause(700));
    }
  };

  return (
    <div className="game-pairs">
      <p className="game-instruction">{young ? "Ťukni na obrázek a pak na jeho slovo." : "Vyber pojem vlevo a k němu správnou dvojici vpravo."}{data.boards.length > 1 && <span className="muted"> {board + 1}/{data.boards.length}</span>}</p>
      <div className="pairs-cols">
        <div className="pairs-col" role="group" aria-label="Vlevo">
          {b.pairs.map((p) => {
            const l = left(p);
            return (
              <button key={p.key} type="button" className={`pair-item ${sel === p.key ? "selected" : ""} ${done.has(p.key) ? "done" : ""}`} aria-pressed={sel === p.key} disabled={done.has(p.key)} onClick={() => { setSel(p.key); if (readAloud && l.text) speaker.say(l.text, p.aLang ?? lang); }}>
                {l.pic ? <span className="pic" role="img" aria-label={p.b}>{l.pic}</span> : l.text}
              </button>
            );
          })}
        </div>
        <div className="pairs-col" role="group" aria-label="Vpravo">
          {b.right.map((p) => (
            <button key={p.key} type="button" className={`pair-item ${done.has(p.key) ? "done" : ""} ${wrong === p.key ? "wrong" : ""}`} disabled={done.has(p.key) || !sel} onClick={() => choose(p)}>
              {right(p)}
            </button>
          ))}
        </div>
      </div>
      {!sel && <p className="muted small center-text">{young ? "Nejdřív vyber vlevo." : "Nejdřív vyber položku vlevo."}</p>}
    </div>
  );
}
