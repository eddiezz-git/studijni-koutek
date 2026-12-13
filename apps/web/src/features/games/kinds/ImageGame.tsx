import { useEffect, useState } from "react";
import { gradeTextKnowledge } from "@sk/grading";
import type { ImageTask } from "@sk/practice";
import { loadImage, type ImageDoc } from "../../../data/images";
import { sfx } from "../sfx";
import { pause, type KindProps } from "./types";

/**
 * Interactive picture: find the place of a label (tap), or name a marked place
 * (blind map, covered labels). Places are buttons, so a keyboard works too.
 */
export function ImageGame({ data, young, sounds, onAnswer, onDone, familyId }: KindProps<{ tasks: ImageTask[] }>) {
  const [i, setI] = useState(0);
  const [img, setImg] = useState<ImageDoc | null | undefined>(undefined);
  const [wrong, setWrong] = useState<string[]>([]);
  const [value, setValue] = useState("");
  const [tries, setTries] = useState(0);
  const [state, setState] = useState<"ask" | "right" | "shown">("ask");
  const [solved, setSolved] = useState<string[]>([]);
  const t = data.tasks[i]!;
  const target = t.regions.find((r) => r.id === t.target)!;

  useEffect(() => {
    setImg(undefined);
    void loadImage(familyId, t.imageId).then(setImg);
  }, [familyId, t.imageId]);

  const done = (ok: boolean, response: string) => {
    onAnswer({ key: t.key, ...(t.skillId ? { skillId: t.skillId } : {}), prompt: `${t.title}: ${target.label}`, response, expected: target.label, first: ok && wrong.length === 0 && tries === 0, tries: wrong.length + tries + 1, hint: ok ? 0 : 4 });
    setSolved([...solved, `${t.imageId}/${t.target}`]);
    setState(ok ? "right" : "shown");
    if (ok && t.mode === "tap") setTimeout(next, pause(young ? 1100 : 800));
  };
  const next = () => {
    setWrong([]);
    setValue("");
    setTries(0);
    setState("ask");
    if (i + 1 < data.tasks.length) setI(i + 1);
    else {
      sfx("done", sounds);
      onDone();
    }
  };
  const tap = (id: string) => {
    if (t.mode !== "tap" || state !== "ask" || wrong.includes(id)) return;
    if (id === t.target) {
      sfx("ok", sounds);
      done(true, target.label);
    } else {
      sfx("bad", sounds);
      const w = [...wrong, id];
      setWrong(w);
      if (w.length >= 3) done(false, t.regions.find((r) => r.id === id)?.label ?? "");
    }
  };
  const submit = () => {
    const r = gradeTextKnowledge({ accepted: [target.label, ...(target.accepted ?? [])], ignoreCase: true, ignoreDiacritics: false }, value);
    if (r.outcome !== "incorrect") {
      sfx("ok", sounds);
      done(true, value.trim());
    } else if (tries >= 1) {
      sfx("bad", sounds);
      done(false, value.trim());
    } else {
      sfx("bad", sounds);
      setTries(1);
    }
  };

  const pct = (v: number) => `${v * 100}%`;
  return (
    <div className="game-image">
      <p className="game-instruction">
        {t.mode === "tap" ? <>Ťukni na: <b>{target.label}</b></> : <>Jak se jmenuje označené místo?</>} <span className="muted">{i + 1}/{data.tasks.length}</span>
      </p>
      {img === undefined && <p className="muted center-text">Načítám obrázek…</p>}
      {img === null && <p className="error center-text">Obrázek se nepodařilo načíst.</p>}
      {img && (
        <div className="image-stage" style={{ aspectRatio: `${img.w} / ${img.h}` }}>
          <img src={img.data} alt={t.title} />
          {t.regions.map((r, k) => {
            const isTarget = r.id === t.target;
            const known = solved.includes(`${t.imageId}/${r.id}`) && !isTarget;
            return (
              <button
                key={r.id}
                type="button"
                className={`image-region ${t.mode === "name" && isTarget ? "target" : ""} ${wrong.includes(r.id) ? "wrong" : ""} ${state !== "ask" && isTarget ? "right" : ""}`}
                style={{ left: pct(r.x), top: pct(r.y), width: pct(r.w), height: pct(r.h) }}
                onClick={() => tap(r.id)}
                tabIndex={t.mode === "tap" ? 0 : -1}
                aria-label={t.mode === "tap" ? `Místo ${k + 1}` : isTarget ? "Označené místo" : `Místo ${k + 1}`}
              >
                {(t.mode === "name" && isTarget) || (state !== "ask" && isTarget) ? <span className="region-tag">{state !== "ask" ? r.label : "?"}</span> : known ? <span className="region-tag known">{r.label}</span> : null}
              </button>
            );
          })}
        </div>
      )}
      {t.mode === "name" && state === "ask" && (
        <form className="type-row" onSubmit={(e) => { e.preventDefault(); if (value.trim()) submit(); }}>
          <input aria-label="Název místa" value={value} onChange={(e) => setValue(e.target.value)} autoFocus autoComplete="off" spellCheck={false} />
          <button className="btn primary" disabled={!value.trim()}>Odeslat</button>
        </form>
      )}
      {t.mode === "name" && tries > 0 && state === "ask" && <p className="muted center-text">Ještě ne. Začíná na „{target.label.charAt(0)}“.</p>}
      {wrong.length > 0 && state === "ask" && t.mode === "tap" && <p className="error center-text" role="status">{young ? "Tady to není. Zkus jinde." : "Tady to není, zkus to znovu."}</p>}
      {state === "shown" && (
        <div className="feedback bad" role="status">
          <strong>Správně je:</strong> {target.label}
          <button type="button" className="btn primary" onClick={next} autoFocus>Další</button>
        </div>
      )}
      {state === "right" && t.mode === "name" && (
        <div className="feedback good" role="status">
          <strong>Správně.</strong>
          <button type="button" className="btn primary" onClick={next} autoFocus>Další</button>
        </div>
      )}
    </div>
  );
}
