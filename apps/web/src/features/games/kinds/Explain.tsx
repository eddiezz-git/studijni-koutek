import { useState } from "react";
import type { ExplainTask } from "@sk/practice";
import type { KindProps } from "./types";

/**
 * Explain in own words: after sending, the sample answer is shown and the child
 * compares. The answer is never marked wrong automatically; the parent can grade it in Výsledky.
 */
export function Explain({ data, onAnswer, onDone }: KindProps<{ tasks: ExplainTask[] }>) {
  const [i, setI] = useState(0);
  const [value, setValue] = useState("");
  const [sent, setSent] = useState(false);
  const t = data.tasks[i]!;
  const self = (s: "ok" | "partly" | "not-yet") => {
    onAnswer({ key: t.key, ...(t.skillId ? { skillId: t.skillId } : {}), prompt: t.prompt, response: value.trim(), expected: t.sample, first: false, tries: 1, hint: 0, review: { self: s } });
    setValue("");
    setSent(false);
    if (i + 1 < data.tasks.length) setI(i + 1);
    else onDone();
  };
  return (
    <div className="game-explain">
      <p className="game-instruction">Vysvětli vlastními slovy <span className="muted">{i + 1}/{data.tasks.length}</span></p>
      <p className="tf-statement">{t.prompt}</p>
      <label className="field">
        <span>Tvoje vysvětlení</span>
        <textarea rows={5} value={value} onChange={(e) => setValue(e.target.value)} disabled={sent} />
      </label>
      {!sent ? (
        <button type="button" className="btn primary" disabled={value.trim().length < 3} onClick={() => setSent(true)}>Odeslat a porovnat</button>
      ) : (
        <div className="feedback review" role="status">
          <strong>Vzorové vysvětlení</strong>
          <p>{t.sample}</p>
          {t.explanation && <p className="muted">{t.explanation}</p>}
          <p>Porovnej se vzorem. Jak se ti to povedlo?</p>
          <div className="row-wrap">
            <button type="button" className="btn primary" onClick={() => self("ok")}>✓ Mám to podobně</button>
            <button type="button" className="btn" onClick={() => self("partly")}>Částečně</button>
            <button type="button" className="btn" onClick={() => self("not-yet")}>Ještě to neumím vysvětlit</button>
          </div>
          <p className="muted small">Rodič se na odpověď může podívat ve Výsledcích.</p>
        </div>
      )}
    </div>
  );
}
