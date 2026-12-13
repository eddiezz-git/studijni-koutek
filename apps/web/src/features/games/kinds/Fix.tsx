import { useState } from "react";
import { gradeTextKnowledge } from "@sk/grading";
import type { FixTask } from "@sk/practice";
import { sfx } from "../sfx";
import type { KindProps } from "./types";

/** Find the mistake (tap the word), then write the correction. */
export function Fix({ data, sounds, onAnswer, onDone }: KindProps<{ tasks: FixTask[] }>) {
  const [i, setI] = useState(0);
  const [found, setFound] = useState(false);
  const [misses, setMisses] = useState<number[]>([]);
  const [value, setValue] = useState("");
  const [tries, setTries] = useState(0);
  const [state, setState] = useState<"ask" | "right" | "shown">("ask");
  const t = data.tasks[i]!;
  const inWrong = (k: number) => k >= t.wrongFrom && k <= t.wrongTo;

  const tap = (k: number) => {
    if (found) return;
    if (inWrong(k)) {
      sfx("ok", sounds);
      setFound(true);
    } else {
      sfx("bad", sounds);
      setMisses([...misses, k]);
    }
  };
  const finish = (ok: boolean, typed: string) => {
    onAnswer({ key: t.key, ...(t.skillId ? { skillId: t.skillId } : {}), prompt: t.tokens.join(" "), response: typed, expected: t.correct, first: ok && misses.length === 0 && tries === 0, tries: misses.length + tries + 1, hint: ok ? 0 : 4 });
    setState(ok ? "right" : "shown");
  };
  const submit = () => {
    if (!value.trim()) return;
    const r = gradeTextKnowledge({ accepted: [t.correct], ignoreCase: true, ignoreDiacritics: false }, value);
    if (r.outcome !== "incorrect") {
      sfx("ok", sounds);
      finish(true, value.trim());
    } else if (tries >= 1) {
      sfx("bad", sounds);
      finish(false, value.trim());
    } else {
      sfx("bad", sounds);
      setTries(tries + 1);
    }
  };
  const next = () => {
    setFound(false);
    setMisses([]);
    setValue("");
    setTries(0);
    setState("ask");
    if (i + 1 < data.tasks.length) setI(i + 1);
    else {
      sfx("done", sounds);
      onDone();
    }
  };

  return (
    <div className="game-fix">
      <p className="game-instruction">{found ? "Napiš, co tam má být správně." : "Ťukni na chybu."} <span className="muted">{i + 1}/{data.tasks.length}</span></p>
      <p className="fix-text">
        {t.tokens.map((w, k) => (
          <button key={k} type="button" className={`fix-word ${found && inWrong(k) ? "found" : ""} ${misses.includes(k) ? "miss" : ""}`} onClick={() => tap(k)} disabled={found || misses.includes(k)}>{w}</button>
        ))}
      </p>
      {misses.length > 0 && !found && <p className="muted center-text">Tohle je v pořádku. Hledej dál.</p>}
      {found && state === "ask" && (
        <form className="type-row" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <input aria-label="Oprava" value={value} onChange={(e) => setValue(e.target.value)} autoFocus autoComplete="off" spellCheck={false} />
          <button className="btn primary" disabled={!value.trim()}>Opravit</button>
        </form>
      )}
      {tries > 0 && state === "ask" && <p className="muted center-text">Ještě ne. Začíná na „{t.correct.charAt(0)}“.</p>}
      {state !== "ask" && (
        <div className={`feedback ${state === "right" ? "good" : "bad"}`} role="status">
          <strong>{state === "right" ? "Správně opraveno." : "Správně je:"}</strong> {state === "shown" && <b>{t.correct}</b>}
          {t.explanation && <p>{t.explanation}</p>}
          <button type="button" className="btn primary" onClick={next} autoFocus>Další</button>
        </div>
      )}
    </div>
  );
}
