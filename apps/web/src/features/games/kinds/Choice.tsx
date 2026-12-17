import { useEffect, useState } from "react";
import type { ChoiceTask } from "@sk/practice";
import { sfx } from "../sfx";
import { pause, type KindProps } from "./types";

/** One question, several options (letters, pictures, words). A wrong option is crossed out and the child tries again. */
export function Choice({ data, young, speaker, readAloud, sounds, onAnswer, onDone }: KindProps<{ tasks: ChoiceTask[] }>) {
  const [i, setI] = useState(0);
  const [wrong, setWrong] = useState<string[]>([]);
  const [right, setRight] = useState(false);
  const t = data.tasks[i]!;

  useEffect(() => {
    // Listening tasks and beginning readers hear the task at once.
    if (t.speak && (t.listen || readAloud)) speaker.say(t.speak.text, t.speak.lang);
  }, [i]); // eslint-disable-line react-hooks/exhaustive-deps

  const next = () => {
    setWrong([]);
    setRight(false);
    if (i + 1 < data.tasks.length) setI(i + 1);
    else {
      sfx("done", sounds);
      onDone();
    }
  };
  const choose = (id: string) => {
    if (right || wrong.includes(id)) return;
    if (id === t.correct) {
      sfx("ok", sounds);
      setRight(true);
      const o = t.options.find((x) => x.id === id)!;
      onAnswer({ key: t.key, ...(t.skillId ? { skillId: t.skillId } : {}), prompt: `${t.prompt} ${t.show?.text ?? t.speak?.text ?? ""}`.trim(), response: o.text || o.emoji || id, expected: o.text || o.emoji || id, first: wrong.length === 0, tries: wrong.length + 1, hint: 0 });
      if (!t.explanation) setTimeout(next, pause(young ? 1000 : 700));
    } else {
      sfx("bad", sounds);
      setWrong([...wrong, id]);
    }
  };

  return (
    <div className="game-choice">
      <p className="game-instruction">{t.prompt} <span className="muted">{i + 1}/{data.tasks.length}</span></p>
      <div className="choice-show">
        {t.show?.emoji && <span className="pic big" aria-hidden={!!t.show.text} role={t.show.text ? undefined : "img"} aria-label={t.show.text ? undefined : "obrázek"}>{t.show.emoji}</span>}
        {t.show?.text && <span className="word">{t.show.text}</span>}
        {t.speak && speaker.can(t.speak.lang) && (
          <span className="replay">
            <button type="button" className="speak" aria-label="Přehrát znovu" onClick={() => speaker.say(t.speak!.text, t.speak!.lang)}>🔊</button>
            <button type="button" className="speak" aria-label="Přehrát pomaleji" onClick={() => speaker.say(t.speak!.text, t.speak!.lang, true)}>🐢</button>
          </span>
        )}
      </div>
      <div className={`choice-options ${t.pictures ? "pictures" : ""}`}>
        {t.options.map((o) => (
          <button
            key={o.id}
            type="button"
            className={`choice-opt ${o.text && /\p{Extended_Pictographic}/u.test(o.text) && !/[0-9A-Za-z]/.test(o.text) ? "pics" : ""} ${wrong.includes(o.id) ? "wrong" : ""} ${right && o.id === t.correct ? "right" : ""}`}
            disabled={wrong.includes(o.id) || right}
            onClick={() => choose(o.id)}
            aria-label={o.emoji && !o.text ? `obrázek ${t.options.indexOf(o) + 1}` : undefined}
          >
            {o.emoji && <span className="pic" aria-hidden="true">{o.emoji}</span>}
            {o.text && <span>{o.text}</span>}
          </button>
        ))}
      </div>
      {wrong.length > 0 && !right && <p className="error center-text" role="status">{young ? "Zkus jinou." : "To není ono, zkus to znovu."}</p>}
      {right && t.explanation && (
        <div className="feedback good" role="status">
          <p>{t.explanation}</p>
          <button type="button" className="btn primary" onClick={next} autoFocus>Další</button>
        </div>
      )}
    </div>
  );
}
