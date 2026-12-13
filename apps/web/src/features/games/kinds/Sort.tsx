import { useState } from "react";
import type { SortRound } from "@sk/practice";
import { sfx } from "../sfx";
import { pause, type KindProps } from "./types";

/** Sorting one item at a time: tap the group it belongs to. */
export function Sort({ data, young, speaker, readAloud, sounds, lang, onAnswer, onDone }: KindProps<{ round: SortRound }>) {
  const { categories, items } = data.round;
  const [i, setI] = useState(0);
  const [tries, setTries] = useState(0);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [placed, setPlaced] = useState<Record<string, string[]>>({});
  const item = items[i];
  if (!item) return null;

  const choose = (catId: string) => {
    if (msg?.ok) return;
    const t = tries + 1;
    if (catId === item.categoryId) {
      sfx("ok", sounds);
      const cat = categories.find((c) => c.id === catId)!;
      onAnswer({ key: item.key, ...(item.skillId ? { skillId: item.skillId } : {}), prompt: item.text, response: cat.title, expected: cat.title, first: t === 1, tries: t, hint: 0 });
      setPlaced({ ...placed, [catId]: [...(placed[catId] ?? []), item.emoji ?? item.text] });
      setMsg({ ok: true, text: young ? "Ano! 🎉" : "Správně." });
      setTimeout(() => {
        setMsg(null);
        setTries(0);
        if (i + 1 < items.length) setI(i + 1);
        else {
          sfx("done", sounds);
          onDone();
        }
      }, pause(young ? 900 : 700));
    } else {
      sfx("bad", sounds);
      setTries(t);
      setMsg({ ok: false, text: young ? "Zkus jinou skupinu." : "Sem nepatří, zkus to znovu." });
    }
  };

  return (
    <div className="game-sort">
      <p className="game-instruction">{young ? "Kam to patří?" : "Do které skupiny patří?"} <span className="muted">{i + 1}/{items.length}</span></p>
      <div className="sort-item" aria-live="polite">
        {item.emoji && <span className="pic" aria-hidden="true">{item.emoji}</span>}
        <span className="word">{item.text}</span>
        {readAloud && speaker.can(lang) && <button type="button" className="speak" aria-label="Přečíst" onClick={() => speaker.say(item.text, lang)}>🔊</button>}
      </div>
      <div className="sort-cats">
        {categories.map((c) => (
          <button key={c.id} type="button" className="sort-cat" onClick={() => choose(c.id)}>
            <span className="cat-title">{c.emoji ? `${c.emoji} ` : ""}{c.title}</span>
            {!young && (placed[c.id]?.length ?? 0) > 0 && <span className="cat-items muted small">{placed[c.id]!.join(", ")}</span>}
            {young && (placed[c.id]?.length ?? 0) > 0 && <span className="cat-items" aria-hidden="true">{placed[c.id]!.join(" ")}</span>}
          </button>
        ))}
      </div>
      {msg && <p className={msg.ok ? "ok center-text" : "error center-text"} role="status">{msg.text}</p>}
    </div>
  );
}
