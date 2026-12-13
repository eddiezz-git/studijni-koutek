import { useEffect, useRef, useState } from "react";
import type { PairMat, PexesoCard } from "@sk/practice";
import { sfx } from "../sfx";
import { pause, type KindProps } from "./types";

/** Pexeso: turn two cards, a pair stays open. Turning a wrong card is memory, not a mistake in knowledge. */
export function Pexeso({ data, young, speaker, readAloud, sounds, lang, onAnswer, onDone }: KindProps<{ cards: PexesoCard[]; pairs: PairMat[]; pictures: boolean }>) {
  const [open, setOpen] = useState<string[]>([]);
  const [found, setFound] = useState<Set<string>>(new Set());
  const turns = useRef(0);
  const misses = useRef(new Map<string, number>());
  const lock = useRef(false);

  useEffect(() => {
    if (found.size === data.pairs.length && data.pairs.length) {
      sfx("done", sounds);
      onDone(Math.max(0, turns.current - data.pairs.length));
    }
  }, [found]); // eslint-disable-line react-hooks/exhaustive-deps

  const flip = (c: PexesoCard) => {
    if (lock.current || open.includes(c.id) || found.has(c.pairKey)) return;
    if (readAloud && c.text) speaker.say(c.text, c.lang ?? (c.side === "a" ? lang : "cs"));
    const next = [...open, c.id];
    setOpen(next);
    if (next.length < 2) return;
    turns.current++;
    const [x, y] = next.map((id) => data.cards.find((k) => k.id === id)!);
    if (x!.pairKey === y!.pairKey) {
      sfx("ok", sounds);
      const p = data.pairs.find((q) => q.key === x!.pairKey)!;
      const m = misses.current.get(p.key) ?? 0;
      onAnswer({ key: p.key, ...(p.skillId ? { skillId: p.skillId } : {}), prompt: p.a, response: p.b, expected: p.b, first: m === 0, tries: m + 1, hint: 0 });
      setFound(new Set([...found, p.key]));
      setOpen([]);
    } else {
      for (const k of [x!, y!]) misses.current.set(k.pairKey, (misses.current.get(k.pairKey) ?? 0) + 1);
      lock.current = true;
      setTimeout(() => {
        setOpen([]);
        lock.current = false;
      }, pause(young ? 1300 : 1000));
    }
  };

  const cols = data.cards.length <= 6 ? 3 : data.cards.length <= 8 ? 4 : data.cards.length <= 12 ? 4 : 5;
  return (
    <div className="game-pexeso">
      <p className="game-instruction">{young ? "Najdi dvojice." : "Otoč dvě karty a najdi dvojice."} <span className="muted">{found.size}/{data.pairs.length}</span></p>
      <div className="pexeso-grid" style={{ ["--cols" as string]: cols }}>
        {data.cards.map((c, i) => {
          const shown = open.includes(c.id) || found.has(c.pairKey);
          return (
            <button
              key={c.id}
              type="button"
              className={`pexeso-card ${shown ? "shown" : ""} ${found.has(c.pairKey) ? "found" : ""}`}
              onClick={() => flip(c)}
              aria-label={shown ? `${c.emoji ? "obrázek " : ""}${c.text || c.emoji}` : `Karta ${i + 1}, otočit`}
              aria-pressed={shown}
              disabled={found.has(c.pairKey)}
            >
              {shown ? (
                <span className="face">
                  {c.emoji && <span className="pic" aria-hidden="true">{c.emoji}</span>}
                  {c.text && <span className="word">{c.text}</span>}
                </span>
              ) : (
                <span className="back" aria-hidden="true">🌳</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
