import { useState } from "react";
import { gradeTextKnowledge } from "@sk/grading";
import type { TypeTask } from "@sk/practice";
import { sfx } from "../sfx";
import type { KindProps } from "./types";

/**
 * Written recall with stepped help (Oppia, Khan): after a wrong answer the next
 * hint appears; after the third the answer is shown. A task answered wrongly
 * comes back once at the end to check understanding (not counted again).
 */
export function TypeAnswer({ data, young, speaker, sounds, onAnswer, onDone }: KindProps<{ tasks: TypeTask[] }>) {
  const [queue, setQueue] = useState(() => data.tasks.map((t) => ({ t, again: false })));
  const [i, setI] = useState(0);
  const [value, setValue] = useState("");
  const [hint, setHint] = useState(0);
  const [tries, setTries] = useState(0);
  const [state, setState] = useState<"ask" | "right" | "shown">("ask");
  const [note, setNote] = useState("");
  const { t, again } = queue[i]!;
  const hints = t.clues ? t.clues.slice(1) : t.hints;
  const clues = t.clues ? t.clues.slice(0, 1 + hint) : [];

  const record = (ok: boolean) => {
    if (again) return;
    onAnswer({ key: t.key, ...(t.skillId ? { skillId: t.skillId } : {}), prompt: t.clues ? t.clues.join(" ") : `${t.prompt} ${t.show?.text ?? ""}`.trim(), response: value.trim(), expected: t.accepted[0]!, first: ok && tries === 0, tries: tries + 1, hint: ok ? Math.min(3, hint) : 4 });
  };
  const submit = () => {
    if (!value.trim() || state !== "ask") return;
    const r = gradeTextKnowledge({ accepted: t.accepted, ignoreCase: true, ignoreDiacritics: false }, value);
    if (r.outcome !== "incorrect") {
      sfx("ok", sounds);
      record(true);
      setState("right");
      setNote(r.outcome === "review" ? "Správně (jen se liší interpunkce)." : "");
      return;
    }
    sfx("bad", sounds);
    const nextTries = tries + 1;
    setTries(nextTries);
    if (r.reason === "diacritics") {
      setNote("Skoro! Zkontroluj háčky a čárky.");
      return;
    }
    if (hint < hints.length) {
      setHint(hint + 1);
      setNote(t.clues ? "Tady je další indicie." : "Ještě ne. Pomůže ti nápověda.");
    } else {
      record(false);
      setState("shown");
      setNote("");
      // Understanding is checked again at the end.
      if (!again) setQueue((q) => [...q, { t, again: true }]);
    }
  };
  const next = () => {
    setValue("");
    setHint(0);
    setTries(0);
    setState("ask");
    setNote("");
    if (i + 1 < queue.length) setI(i + 1);
    else {
      sfx("done", sounds);
      onDone();
    }
  };

  return (
    <div className="game-type">
      <p className="game-instruction">{t.prompt} <span className="muted">{Math.min(i + 1, data.tasks.length)}/{data.tasks.length}{again ? " · opakování" : ""}</span></p>
      {(t.show?.emoji || t.show?.text) && (
        <div className="choice-show">
          {t.show.emoji && <span className="pic big" aria-hidden="true">{t.show.emoji}</span>}
          {t.show.text && <span className="word">{t.show.text}</span>}
        </div>
      )}
      {t.clues && (
        <ol className="clues">
          {clues.map((c, k) => <li key={k}>🔎 {c}</li>)}
        </ol>
      )}
      <form
        className="type-row"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <input
          aria-label="Odpověď"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          disabled={state !== "ask"}
          autoFocus
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          lang={t.lang}
        />
        <button className="btn primary" disabled={state !== "ask" || !value.trim()}>Odeslat</button>
      </form>
      {state === "ask" && hint < hints.length && (
        <button type="button" className="btn ghost small" onClick={() => setHint(hint + 1)}>{t.clues ? "🔎 Další indicie" : "💡 Nápověda"}</button>
      )}
      {!t.clues && hint > 0 && state === "ask" && (
        <ul className="hints">
          {hints.slice(0, hint).filter((_, k) => k < 2 || hint > 2).map((h, k) => <li key={k}>💡 {h}</li>)}
        </ul>
      )}
      {note && <p className={state === "right" ? "ok center-text" : "muted center-text"} role="status">{note}</p>}
      {state !== "ask" && (
        <div className={`feedback ${state === "right" ? "good" : "bad"}`} role="status">
          <strong>{state === "right" ? (young ? "Výborně! 🎉" : "Správně.") : "Správná odpověď:"}</strong> {state === "shown" && <b>{t.accepted[0]}</b>}
          {t.lang === "en" && speaker.can("en") && <button type="button" className="speak" aria-label="Přehrát" onClick={() => speaker.say(t.accepted[0]!, "en")}>🔊</button>}
          {t.explanation && <p>{t.explanation}</p>}
          {state === "shown" && !again && <p className="muted small">Tahle úloha přijde ještě jednou na konci.</p>}
          <button type="button" className="btn primary" onClick={next} autoFocus>Další</button>
        </div>
      )}
    </div>
  );
}
