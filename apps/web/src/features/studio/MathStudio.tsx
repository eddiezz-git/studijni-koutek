// Rodičovské studio – matematické dovednosti (ADR-023).
import { useEffect, useState } from "react";
import { CATEGORY_LIST, addDays, categoryLabel, tableLevel, type MathCategory, type MathState } from "@sk/practice";
import { loadMath, setMathChallenge, activeMathChallenge } from "../../data/math";
import { todayIso } from "../../data/rewards";
import { MapLegend, TimesMap, factLabel } from "../math/shared";
import { ChildTabs, useStudio } from "./Studio";

export function MathStudio() {
  const { familyId, students, childId, patchStudent } = useStudio();
  const child = students.find((s) => s.id === childId) ?? students[0];
  const [st, setSt] = useState<MathState | null>(null);
  const [kind, setKind] = useState<"mul" | "div">("mul");
  const [tables, setTables] = useState<number[]>([7, 8]);
  const [cat, setCat] = useState<MathCategory>("mala-nasobilka");
  const [count, setCount] = useState(15);
  const [mode, setMode] = useState("practice");
  useEffect(() => {
    if (!child) return;
    setSt(null);
    loadMath(familyId, child.id).then(setSt);
  }, [familyId, child?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!child) return <main className="page"><p className="muted">Zatím tu nejsou žádné děti.</p></main>;

  const today = todayIso();
  const facts = st ? Object.entries(st.facts) : [];
  const hardest = [...facts].filter(([, f]) => f.w > 0).sort((a, b) => b[1].w - a[1].w || a[1].lvl - b[1].lvl).slice(0, 8);
  const answers = facts.reduce((n, [, f]) => n + f.a, 0);
  const helped = facts.reduce((n, [, f]) => n + f.h, 0);
  const sessions = st?.sessions ?? [];
  const weeks = [3, 2, 1, 0].map((w) => {
    const from = addDays(today, -7 * w - 6), to = addDays(today, -7 * w);
    const ss = sessions.filter((s) => s.at.slice(0, 10) >= from && s.at.slice(0, 10) <= to);
    const tot = ss.reduce((n, s) => n + s.total, 0), ok = ss.reduce((n, s) => n + s.correct, 0);
    return { from, n: ss.length, tot, rate: tot ? ok / tot : null };
  });
  const days14 = new Set(sessions.filter((s) => s.at.slice(0, 10) > addDays(today, -14)).map((s) => s.at.slice(0, 10))).size;
  // Recommendation from the data: tables with the most wrong facts.
  const byTable = new Map<number, number>();
  for (const [k, f] of facts) { const m = k.match(/^m(\d+)x(\d+)$/) ?? k.match(/^d\d+:(\d+)$/); if (m && f.w > 0 && f.lvl <= 2) { const t = +m[1]!; byTable.set(t, (byTable.get(t) ?? 0) + 1); } }
  const weak = [...byTable.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2);
  const mc = activeMathChallenge(child.mathChallenge);

  const send = async () => {
    const needsTables = CATEGORY_LIST.find((c) => c.id === cat)?.tables;
    const label = `${categoryLabel(cat)}${needsTables && tables.length ? ` – ${tables.length > 1 ? "násobilky" : "násobilka"} ${tables.slice(0, -1).join(", ")}${tables.length > 1 ? " a " : ""}${tables[tables.length - 1]}` : ""}, celkem ${count} příkladů.`;
    const c = { categories: [cat], tables: needsTables ? tables : [], count, mode, setAt: new Date().toISOString(), label };
    await setMathChallenge(familyId, child.id, c);
    patchStudent(child.id, { mathChallenge: c });
  };
  const cancel = async () => { await setMathChallenge(familyId, child.id, null); patchStudent(child.id, { mathChallenge: undefined }); };

  return (
    <main className="page math-studio">
      <h1>Matematika</h1>
      <ChildTabs />
      {!st ? <p className="muted">Načítám…</p> : (
        <>
          <section className="km-summary">
            <div className="card">
              <h2 className="section-title">Přehled</h2>
              <p className="muted small">Tréninků celkem: {sessions.length} (posledních 14 dní: {days14} {days14 === 1 ? "den" : days14 < 5 ? "dny" : "dní"}). Odpovědí: {answers}, s nápovědou {answers ? Math.round((helped / answers) * 100) : 0} %.</p>
              <div className="trend big" aria-label="Úspěšnost po týdnech">
                {weeks.map((w) => <span key={w.from} className="trend-bar" title={`od ${w.from}: ${w.n} tréninků, ${w.tot} příkladů${w.rate !== null ? `, ${Math.round(w.rate * 100)} %` : ""}`} style={{ height: w.rate === null ? "2px" : `${Math.max(4, w.rate * 40)}px`, opacity: w.rate === null ? 0.3 : 1 }} />)}
              </div>
              <p className="muted small">Sloupce: úspěšnost v posledních 4 týdnech.</p>
            </div>
            <div className="card">
              <h2 className="section-title">Nejobtížnější příklady</h2>
              {hardest.length ? <ul className="plain">{hardest.map(([k, f]) => <li key={k}><b>{factLabel(k)}</b> <span className="muted small">– chybně {f.w}× z {f.a}{f.wa.length ? `, odpovědi: ${f.wa.join(", ")}` : ""}</span></li>)}</ul> : <p className="muted small">Zatím bez chyb.</p>}
            </div>
            <div className="card">
              <h2 className="section-title">Doporučení</h2>
              {weak.length ? <p>Nejvíc nejistých spojů je v {weak.map(([t, n]) => `násobilce ${t} (${n})`).join(" a ")}. Doporučujeme krátký trénink zaměřený na {weak.length > 1 ? "tyto násobilky" : "tuto násobilku"}.</p> : <p className="muted small">Data zatím neukazují konkrétní slabé místo.</p>}
              {weak.length > 0 && <button className="btn small" onClick={() => { setCat("mala-nasobilka"); setTables(weak.map(([t]) => t).filter((t) => t <= 10)); }}>Předvyplnit výzvu</button>}
            </div>
          </section>

          <section className="card stack">
            <div className="row-between wrap">
              <h2 className="section-title">Mapa násobilky</h2>
              <div className="seg-tabs small">
                <button className={kind === "mul" ? "on" : ""} onClick={() => setKind("mul")}>Násobení</button>
                <button className={kind === "div" ? "on" : ""} onClick={() => setKind("div")}>Dělení</button>
              </div>
            </div>
            <TimesMap state={st} kind={kind} />
            <MapLegend />
            <div className="table-bars">
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => { const tl = tableLevel(st, n); return (
                <div key={n} className="table-bar"><span>{n}</span><span className="bar"><span style={{ width: `${tl.mastered * 10}%` }} /></span><span className="muted small">{tl.mastered}/10</span></div>
              ); })}
            </div>
          </section>

          <section className="card stack">
            <h2 className="section-title">Zadat výzvu</h2>
            {mc && <p className="good">Aktivní výzva: {mc.label} <button className="link-btn small" onClick={() => void cancel()}>Zrušit</button></p>}
            <div className="chips">{CATEGORY_LIST.map((c) => <button key={c.id} className={`chip${cat === c.id ? " on" : ""}`} onClick={() => setCat(c.id as MathCategory)}>{c.label}</button>)}</div>
            {CATEGORY_LIST.find((c) => c.id === cat)?.tables && (
              <div className="table-buttons">{(CATEGORY_LIST.find((c) => c.id === cat)?.tables === "big" ? [11, 12, 13, 14, 15, 16, 17, 18, 19, 20] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).map((t) => (
                <button key={t} className={`chip num${tables.includes(t) ? " on" : ""}`} onClick={() => setTables(tables.includes(t) ? tables.filter((x) => x !== t) : [...tables, t].sort((a, b) => a - b))}>{t}</button>
              ))}</div>
            )}
            <div className="chips">{[5, 10, 15, 20, 30].map((n) => <button key={n} className={`chip num${count === n ? " on" : ""}`} onClick={() => setCount(n)}>{n}</button>)}</div>
            <div className="chips">{[["practice", "Procvičuji"], ["learn", "Učím se"], ["test", "Test nanečisto"]].map(([id, l]) => <button key={id} className={`chip${mode === id ? " on" : ""}`} onClick={() => setMode(id!)}>{l}</button>)}</div>
            <button className="btn primary" onClick={() => void send()}>Zadat jako Dnešní výzvu</button>
            <p className="muted small">{child.displayName} uvidí výzvu na úvodní stránce. Za její dokončení dostane denní hvězdu podle stávajících pravidel.</p>
          </section>
        </>
      )}
    </main>
  );
}
