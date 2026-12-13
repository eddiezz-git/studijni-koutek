import { useState } from "react";
import type { StatementMat } from "@sk/practice";
import { sfx } from "../sfx";
import type { KindProps } from "./types";

/** True or false; after every answer the correct information is shown. */
export function TrueFalse({ data, young, speaker, readAloud, sounds, onAnswer, onDone }: KindProps<{ statements: StatementMat[] }>) {
  const [i, setI] = useState(0);
  const [said, setSaid] = useState<boolean | null>(null);
  const s = data.statements[i]!;

  const answer = (v: boolean) => {
    if (said !== null) return;
    setSaid(v);
    const ok = v === s.correct;
    sfx(ok ? "ok" : "bad", sounds);
    onAnswer({ key: s.key, ...(s.skillId ? { skillId: s.skillId } : {}), prompt: s.text, response: v ? "pravda" : "lež", expected: s.correct ? "pravda" : "lež", first: ok, tries: 1, hint: 0 });
  };
  const next = () => {
    setSaid(null);
    if (i + 1 < data.statements.length) setI(i + 1);
    else {
      sfx("done", sounds);
      onDone();
    }
  };
  const ok = said !== null && said === s.correct;
  const info = s.correct ? s.explanation : s.correction ?? s.explanation;

  return (
    <div className="game-tf">
      <p className="game-instruction">{young ? "Je to pravda?" : "Platí tohle tvrzení?"} <span className="muted">{i + 1}/{data.statements.length}</span></p>
      <blockquote className="tf-statement">
        „{s.text}“
        {readAloud && speaker.can("cs") && <button type="button" className="speak" aria-label="Přečíst" onClick={() => speaker.say(s.text, "cs")}>🔊</button>}
      </blockquote>
      {said === null ? (
        <div className="tf-buttons">
          <button type="button" className="btn big tf-true" onClick={() => answer(true)}>👍 Pravda</button>
          <button type="button" className="btn big tf-false" onClick={() => answer(false)}>👎 {young ? "Není pravda" : "Lež"}</button>
        </div>
      ) : (
        <div className={`feedback ${ok ? "good" : "bad"}`} role="status">
          <strong>{ok ? (young ? "Ano, správně! 🎉" : "Správně.") : "Tentokrát ne."}</strong>{" "}
          {s.correct ? "Tvrzení je pravdivé." : "Tvrzení není pravdivé."}
          {info && <p>{info}</p>}
          <button type="button" className="btn primary" onClick={next} autoFocus>{i + 1 < data.statements.length ? "Další" : "Hotovo"}</button>
        </div>
      )}
    </div>
  );
}
