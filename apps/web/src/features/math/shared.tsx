// Shared pieces of the math warm-up (ADR-023): fact labels, the times-table map, dots, keypad.
import { useEffect } from "react";
import { FACT_LEVELS, categoryLabel, combinedMul, fmt, type MathCategory, type MathState } from "@sk/practice";

export function factLabel(fact: string): string {
  let m = fact.match(/^m(\d+)x(\d+)$/);
  if (m) return `${m[1]} × ${m[2]}`;
  m = fact.match(/^d(\d+):(\d+)$/);
  if (m) return `${fmt(+m[1]!)} : ${m[2]}`;
  m = fact.match(/^([a-z-]+)@(\d)$/);
  if (m) return `${categoryLabel(m[1] as MathCategory)} (obtížnost ${m[2]})`;
  return fact;
}

/**
 * Interactive times-table map. Multiplication combines 7 × 8 and 8 × 7 (the
 * cell shows the better known order); division cells are separate facts.
 */
export function TimesMap({ state, kind, from = 1, rows = 10, cols = 10, onPick }: {
  state: MathState; kind: "mul" | "div"; from?: number; rows?: number; cols?: number; onPick?: (fact: string) => void;
}) {
  const head = Array.from({ length: cols }, (_, i) => i + 1);
  return (
    <div className="times-map-wrap">
      <table className={`times-map ${kind}`} aria-label={kind === "mul" ? "Mapa násobilky" : "Mapa dělení"}>
        <thead><tr><th>{kind === "mul" ? "×" : ":"}</th>{head.map((b) => <th key={b} scope="col">{b}</th>)}</tr></thead>
        <tbody>
          {Array.from({ length: rows }, (_, r) => r + from).map((a) => (
            <tr key={a}>
              <th scope="row">{a}</th>
              {head.map((b) => {
                const fact = kind === "mul" ? `m${a}x${b}` : `d${a * b}:${a}`;
                const f = kind === "mul" ? combinedMul(state, a, b) : state.facts[fact];
                const lv = FACT_LEVELS[f?.lvl ?? 0]!;
                const label = kind === "mul" ? `${a} × ${b} = ${a * b}` : `${a * b} : ${a} = ${b}`;
                return (
                  <td key={b} className={`fact-cell c-${lv.color}`}>
                    <button onClick={() => onPick?.(fact)} title={`${label} – ${lv.name}`} aria-label={`${label}, ${lv.name}`}>
                      <span className="fact-val">{kind === "mul" ? a * b : b}</span>
                      <span className="fact-icon" aria-hidden="true">{lv.icon}</span>
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function MapLegend() {
  return (
    <p className="map-legend">
      {FACT_LEVELS.map((l) => <span key={l.lvl} className={`legend-item c-${l.color}`}><span aria-hidden="true">{l.icon}</span> {l.name}</span>)}
    </p>
  );
}

/** a rows × b columns of dots (for small numbers). */
export function Dots({ rows, cols }: { rows: number; cols: number }) {
  if (rows > 10 || cols > 10) return null;
  return (
    <div className="dots" role="img" aria-label={`${rows} řad po ${cols} tečkách`}>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="dots-row">{Array.from({ length: cols }, (_, c) => <span key={c} className={`dot${c >= 5 ? " five" : ""}`} />)}</div>
      ))}
    </div>
  );
}

/** Big numeric keypad; physical digits, Backspace and Enter work too. */
export function Keypad({ value, onChange, onEnter, disabled, maxLen = 6 }: { value: string; onChange: (v: string) => void; onEnter: () => void; disabled?: boolean; maxLen?: number }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (disabled) return;
      const t = e.target as HTMLElement;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      if (/^[0-9]$/.test(e.key)) { if (value.length < maxLen) onChange(value + e.key); e.preventDefault(); }
      else if (e.key === "Backspace") { onChange(value.slice(0, -1)); e.preventDefault(); }
      else if (e.key === "Enter") { onEnter(); e.preventDefault(); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [value, onChange, onEnter, disabled, maxLen]);
  const press = (d: string) => value.length < maxLen && onChange(value + d);
  return (
    <div className="keypad" aria-label="Číselná klávesnice">
      {["7", "8", "9", "4", "5", "6", "1", "2", "3"].map((d) => <button key={d} disabled={disabled} onClick={() => press(d)}>{d}</button>)}
      <button disabled={disabled} onClick={() => onChange(value.slice(0, -1))} aria-label="Smazat">⌫</button>
      <button disabled={disabled} onClick={() => press("0")}>0</button>
      <button className="ok" disabled={disabled || value === ""} onClick={onEnter} aria-label="Potvrdit">OK</button>
    </div>
  );
}
