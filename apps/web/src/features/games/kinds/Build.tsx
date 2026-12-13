import { useMemo, useState } from "react";
import { norm, seededRng, shuffle, type BuildTask } from "@sk/practice";
import { sfx } from "../sfx";
import { pause, type KindProps } from "./types";

/** Build a word from syllables or a sentence from words by tapping them in order. */
export function Build({ data, young, speaker, readAloud, sounds, onAnswer, onDone }: KindProps<{ tasks: BuildTask[] }>) {
  const [i, setI] = useState(0);
  const [used, setUsed] = useState<number[]>([]);
  const [errors, setErrors] = useState(0);
  const [wrong, setWrong] = useState<number | null>(null);
  const t = data.tasks[i]!;
  const pool = useMemo(() => shuffle([...t.parts, ...t.extra], seededRng(i * 17 + t.parts.length)), [t, i]);
  const shown = (s: string) => (t.upper ? s.toUpperCase() : s);
  const built = used.map((k) => pool[k]!);

  const tap = (k: number) => {
    if (used.includes(k) || built.length === t.parts.length) return;
    const expected = t.parts[built.length]!;
    if (norm(pool[k]!) === norm(expected)) {
      const next = [...used, k];
      setUsed(next);
      if (next.length === t.parts.length) {
        sfx("ok", sounds);
        if (t.speak && (readAloud || !young)) speaker.say(t.speak.text, t.speak.lang);
        onAnswer({ key: t.key, ...(t.skillId ? { skillId: t.skillId } : {}), prompt: t.prompt + (t.show?.text ? ` ${t.show.text}` : ""), response: t.parts.join(t.joiner), expected: t.parts.join(t.joiner), first: errors === 0, tries: errors + 1, hint: 0 });
        setTimeout(() => {
          setUsed([]);
          setErrors(0);
          if (i + 1 < data.tasks.length) setI(i + 1);
          else {
            sfx("done", sounds);
            onDone();
          }
        }, pause(1400));
      }
    } else {
      sfx("bad", sounds);
      setErrors(errors + 1);
      setWrong(k);
      setTimeout(() => setWrong(null), pause(700));
    }
  };

  return (
    <div className="game-build">
      <p className="game-instruction">{t.prompt} <span className="muted">{i + 1}/{data.tasks.length}</span></p>
      <div className="choice-show">
        {t.show?.emoji && <span className="pic big" aria-hidden="true">{t.show.emoji}</span>}
        {t.show?.text && <span className="word">{t.show.text}</span>}
        {t.speak && young && speaker.can(t.speak.lang) && <button type="button" className="speak" aria-label="Přehrát slovo" onClick={() => speaker.say(t.speak!.text, t.speak!.lang)}>🔊</button>}
      </div>
      <div className="build-line" aria-live="polite" aria-label="Složeno">
        {built.length ? built.map((p, k) => <span key={k} className="build-part">{shown(p)}</span>) : <span className="muted">{young ? "Ťukej na kousky ve správném pořadí." : "Ťukej na slova ve správném pořadí."}</span>}
      </div>
      <div className="order-pool">
        {pool.map((p, k) => (
          <button key={k} type="button" className={`order-item ${used.includes(k) ? "used" : ""} ${wrong === k ? "wrong" : ""}`} disabled={used.includes(k)} onClick={() => tap(k)}>
            {shown(p)}
          </button>
        ))}
      </div>
      {wrong !== null && <p className="error center-text" role="status">{young ? "Ještě ne." : "Tohle tam teď nepatří."}</p>}
    </div>
  );
}
