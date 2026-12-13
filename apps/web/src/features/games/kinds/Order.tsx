import { useMemo, useState } from "react";
import { seededRng, shuffle, type SequenceMat } from "@sk/practice";
import { sfx } from "../sfx";
import { pause, type KindProps } from "./types";

/** Ordering: tap the items from the first to the last; a wrong tap is checked at once. */
export function Order({ data, young, speaker, readAloud, sounds, onAnswer, onDone }: KindProps<{ sequences: SequenceMat[] }>) {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [errors, setErrors] = useState(0);
  const [wrong, setWrong] = useState<number | null>(null);
  const s = data.sequences[i]!;
  const pool = useMemo(() => shuffle(s.items.map((_, k) => k), seededRng(s.items.length * 31 + i)), [s, i]);

  const tap = (k: number) => {
    if (picked.includes(k)) return;
    if (readAloud) speaker.say(s.items[k]!, "cs");
    if (k === picked.length) {
      const next = [...picked, k];
      setPicked(next);
      if (next.length === s.items.length) {
        sfx("ok", sounds);
        onAnswer({ key: s.key, ...(s.skillId ? { skillId: s.skillId } : {}), prompt: s.title, response: s.items.join(" → "), expected: s.items.join(" → "), first: errors === 0, tries: errors + 1, hint: 0 });
        setTimeout(() => {
          setPicked([]);
          setErrors(0);
          if (i + 1 < data.sequences.length) setI(i + 1);
          else {
            sfx("done", sounds);
            onDone();
          }
        }, pause(1200));
      }
    } else {
      sfx("bad", sounds);
      setErrors(errors + 1);
      setWrong(k);
      setTimeout(() => setWrong(null), pause(700));
    }
  };

  return (
    <div className="game-order">
      <p className="game-instruction">{s.prompt ?? (young ? "Co je první?" : `Seřaď: ${s.title}`)}{data.sequences.length > 1 && <span className="muted"> {i + 1}/{data.sequences.length}</span>}</p>
      {!s.prompt && young && <p className="muted center-text">{s.title}</p>}
      <ol className="order-line" aria-label="Tvoje pořadí">
        {s.items.map((_, n) => (
          <li key={n} className={picked[n] !== undefined ? "filled" : ""}>
            {picked[n] !== undefined ? <>{s.emojis?.[picked[n]!] ? <span className="pic" aria-hidden="true">{s.emojis[picked[n]!]} </span> : null}{s.items[picked[n]!]}</> : <span className="muted">{n + 1}.</span>}
          </li>
        ))}
      </ol>
      <div className="order-pool">
        {pool.map((k) => (
          <button key={k} type="button" className={`order-item ${picked.includes(k) ? "used" : ""} ${wrong === k ? "wrong" : ""}`} disabled={picked.includes(k)} onClick={() => tap(k)}>
            {s.emojis?.[k] && <span className="pic" aria-hidden="true">{s.emojis[k]}</span>}
            <span>{s.items[k]}</span>
          </button>
        ))}
      </div>
      {wrong !== null && <p className="error center-text" role="status">{young ? "Ještě ne. Co je dřív?" : "Tohle ještě nepřichází na řadu."}</p>}
    </div>
  );
}
