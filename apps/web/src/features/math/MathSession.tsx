// Matematická rozcvička – one training (ADR-023): modes, input, hints, adaptation, results.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  BADGES, answerText, checkAnswer, generateSession, givenText, newBadges, recordAnswers, recordKey, similarTask, smartFacts,
  taskFactsInScope, taskForFact, type Given, type MathState, type MathTask, type Recorded,
} from "@sk/practice";
import { loadMath, saveMath } from "../../data/math";
import { claimDaily, todayIso } from "../../data/rewards";
import { useStudent } from "../library/student";
import { Dots, Keypad, factLabel } from "./shared";
import { startRun, type MathRun } from "./MathHome";

interface Done { task: MathTask; correct: boolean; hint: number; ms: number; given: string; retried: boolean }

function readRun(): MathRun | null {
  try { const v = sessionStorage.getItem("sk.math.run"); return v ? (JSON.parse(v) as MathRun) : null; } catch { return null; }
}

/** Easier related fact: 7 × 8 → 7 × 5 (or × 2 / × 10); 56 : 7 → 7 × 8. */
function easierTask(t: MathTask, run: MathRun): Omit<MathTask, "id"> | null {
  const s = run.settings;
  const m = t.fact.match(/^m(\d+)x(\d+)$/);
  if (m) { const a = +m[1]!, b = +m[2]!; const nb = b > 5 ? 5 : b > 2 ? 2 : 10; return taskForFact(`m${a}x${nb}`, s, Math.random); }
  const d = t.fact.match(/^d(\d+):(\d+)$/);
  if (d) { const c = +d[1]!, a = +d[2]!; return taskForFact(`m${a}x${c / a}`, s, Math.random); }
  return null;
}

export function MathSession() {
  const { familyId, studentId, young } = useStudent();
  const navigate = useNavigate();
  const run = useMemo(readRun, []);
  const [state, setState] = useState<MathState | null>(null);
  const [tasks, setTasks] = useState<MathTask[]>([]);
  const [i, setI] = useState(0);
  const [input, setInput] = useState("");
  const [rem, setRem] = useState("");
  const [field, setField] = useState<"q" | "r">("q");
  const [hint, setHint] = useState(0);
  const [dots, setDots] = useState(false);
  const [retry, setRetry] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; given: string } | null>(null);
  const [note, setNote] = useState<Record<string, string>>({});
  const [done, setDone] = useState<Done[]>([]);
  const [left, setLeft] = useState<number | null>(run?.secs ?? null);
  const [result, setResult] = useState<null | { badges: string[]; mastered: string[]; fixed: string[]; star: "none" | "won" | "had"; improvement: string | null; record: { now: number; prev: number } | null }>(null);
  const startedAt = useRef(Date.now());
  const extra = useRef({ inserted: 0, requeued: new Set<string>() });
  const sessionId = useRef(crypto.randomUUID());

  // Build the task list once the state is loaded.
  useEffect(() => {
    if (!run) return;
    loadMath(familyId, studentId).then((st) => {
      setState(st);
      const rng = Math.random;
      const s = run.settings;
      let list: MathTask[];
      if (run.mode === "smart") {
        const facts = smartFacts(st, taskFactsInScope(s), s.count, todayIso(), rng);
        list = facts.map((f, k) => taskForFact(f, s, rng, s.formats[k % s.formats.length] ?? "result")).filter(Boolean).map((t, k) => ({ ...t!, id: `t${k}` }));
      } else if (run.onlyFacts?.length) {
        list = generateSession({ ...s, count: run.mode === "fix" ? Math.min(s.count, Math.max(5, run.onlyFacts.length)) : s.count }, rng, { onlyFacts: run.onlyFacts });
      } else list = generateSession(run.mode === "timed" ? { ...s, count: 40 } : s, rng);
      setTasks(list);
      startedAt.current = Date.now();
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Timed mode: countdown; more tasks are generated when needed.
  useEffect(() => {
    if (run?.mode !== "timed" || left === null || result || !tasks.length) return;
    if (left <= 0) { void finish(done); return; }
    const t = setTimeout(() => setLeft((x) => (x ?? 0) - 1), 1000);
    return () => clearTimeout(t);
  }, [left, tasks.length, result]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!run) return <main className="page"><p>Trénink není nastavený.</p><Link to="/rozcvicka">← Rozcvička</Link></main>;
  if (!state || !tasks.length) return <main className="page muted">Připravuji příklady…</main>;
  if (result) return <MathResults run={run} done={done} result={result} onAgain={() => startRun(navigate, { ...run, challenge: false })} onFix={(facts) => startRun(navigate, { ...run, mode: "fix", onlyFacts: facts, challenge: false })} />;

  const task = tasks[i]!;
  const mode = run.mode;
  const learn = mode === "learn";
  const showHints = learn || (mode === "smart" && young);

  const given = (): Given => {
    if (task.answer.kind === "remainder") return { q: input === "" ? null : +input, r: rem === "" ? null : +rem };
    return { number: input === "" ? null : +input };
  };

  const insertAfter = (add: Omit<MathTask, "id">[], gap: number, msg?: string) => {
    const at = Math.min(i + 1 + gap, tasks.length);
    const items = add.map((t, k) => ({ ...t, id: `x${tasks.length + k}-${Date.now()}` }));
    setTasks((ts) => [...ts.slice(0, at), ...items, ...ts.slice(at)]);
    if (msg && items[0]) setNote((n) => ({ ...n, [items[0]!.id]: msg }));
  };

  const submit = (g: Given) => {
    if (feedback) return;
    const ok = checkAnswer(task, g);
    const gText = givenText(task, g);
    // Learning: one chance to correct a wrong answer.
    if (!ok && learn && !retry) { setRetry(true); setInput(""); setRem(""); setField("q"); return; }
    const usedHelp = hint > 0 || retry || dots;
    const rec: Done = { task, correct: ok, hint: retry ? Math.max(1, hint) : hint + (dots && hint === 0 ? 1 : 0), ms: Date.now() - startedAt.current, given: gText, retried: retry };
    const nextDone = [...done, rec];
    setDone(nextDone);
    // Adaptation (not in the test, not in the timed run).
    if (mode !== "test" && mode !== "timed" && extra.current.inserted < 4) {
      const wrongBefore = done.filter((d) => d.task.fact === task.fact && !d.correct).length;
      if (!ok && wrongBefore >= 1) {
        const e = easierTask(task, run);
        if (e) { insertAfter([e, { ...task }], 0, "Zkusíme nejdřív jednodušší příklad, pak se k tomu vrátíme."); extra.current.inserted += 2; }
      } else if (!ok && !extra.current.requeued.has(task.fact)) {
        extra.current.requeued.add(task.fact);
        insertAfter([{ ...task }], 3, "Tenhle příklad jsi už viděl(a). Zkus to znovu."); extra.current.inserted++;
      } else if (ok && usedHelp && learn) {
        insertAfter([similarTask(task, run.settings, Math.random)], 0, "Teď to zkus sám(a) na podobném příkladu."); extra.current.inserted++;
      }
    }
    if (mode === "test" || mode === "timed") return advance(nextDone);
    setFeedback({ ok, given: gText });
  };

  const advance = (d: Done[] = done) => {
    setFeedback(null); setInput(""); setRem(""); setField("q"); setHint(0); setDots(false); setRetry(false);
    startedAt.current = Date.now();
    if (mode === "timed" && i + 5 >= tasks.length) setTasks((ts) => [...ts, ...generateSession({ ...run.settings, count: 20 }, Math.random, { startId: ts.length + 1000 })]);
    if (i + 1 >= tasks.length && mode !== "timed") return void finish(d);
    setI(i + 1);
  };

  async function finish(d: Done[]) {
    if (!state || !run) return;
    const day = todayIso();
    const recs: Recorded[] = d.map((x) => ({ fact: x.task.fact, correct: x.correct, hint: x.hint, ms: x.ms, ...(x.correct ? {} : { given: x.given }) }));
    const r = recordAnswers(state, recs, day);
    const session = { at: new Date().toISOString(), mode: run.mode, categories: run.settings.categories, total: d.length, correct: d.filter((x) => x.correct).length, independent: d.filter((x) => x.correct && x.hint === 0).length, ...(run.secs ? { secs: run.secs } : {}) };
    let next: MathState = { ...r.state, sessions: [...r.state.sessions, session].slice(-40), settings: run.settings };
    let record: { now: number; prev: number } | null = null;
    if (run.mode === "timed" && run.secs) {
      const key = recordKey(run.secs, run.settings.categories);
      const prev = next.records[key] ?? 0;
      record = { now: session.correct, prev };
      if (session.correct > prev) next = { ...next, records: { ...next.records, [key]: session.correct } };
    }
    const earned = newBadges(next);
    next = { ...next, badges: { ...next.badges, ...Object.fromEntries(earned.map((b) => [b, day])) } };
    // Personal improvement only when documented by an earlier comparable session.
    const same = state.sessions.filter((x) => x.mode !== "timed" && x.categories.join() === run.settings.categories.join() && x.total >= 5).pop();
    const pctNow = session.total ? Math.round((session.correct / session.total) * 100) : 0;
    const pctPrev = same ? Math.round((same.correct / same.total) * 100) : null;
    const improvement = run.mode !== "timed" && pctPrev !== null && session.total >= 5 && pctNow >= pctPrev + 10 ? `Minule ${pctPrev} % správně, dnes ${pctNow} %.` : null;
    await saveMath(familyId, studentId, next);
    let star: "none" | "won" | "had" = "none";
    if (run.challenge) star = (await claimDaily(familyId, studentId, "matematicka-rozcvicka", sessionId.current)) ? "won" : "had";
    setResult({ badges: earned, mastered: r.newlyMastered, fixed: r.fixed, star, improvement, record });
  }

  const n = mode === "timed" ? done.length + 1 : i + 1;
  const total = mode === "timed" ? null : tasks.length;
  const op = task.op;
  const dotsRows = op.kind === "mul" ? op.a : op.b;
  const dotsCols = op.kind === "mul" ? op.b : op.c;
  return (
    <main className="page quiz math-session">
      <header className="topbar">
        <button className="btn small exit-btn" onClick={() => navigate("/rozcvicka")} aria-label="Ukončit">✕</button>
        {total ? <div className="progress-bar"><span style={{ width: `${(i / total) * 100}%` }} /></div> : <div className="timer" aria-live="off">⏱️ {left} s</div>}
        <span className="muted">{total ? `${n}/${total}` : `${done.filter((d) => d.correct).length} ✓`}</span>
        <button className="btn small exit-btn" onClick={() => navigate("/")} aria-label="Domů">🏠</button>
      </header>
      {note[task.id] && !feedback && <p className="adapt-note" role="status">{note[task.id]}</p>}
      <section className="math-task" aria-live="polite">
        <p className="math-text">{task.text}</p>
        {retry && !feedback && <p className="retry-note">Ještě jednou – zkus to opravit.</p>}
      </section>

      {!feedback && (
        <>
          {task.answer.kind === "number" && !task.choices && (
            <>
              <p className="math-input" aria-label="Tvoje odpověď">{input || " "}</p>
              <Keypad value={input} onChange={setInput} onEnter={() => input !== "" && submit(given())} />
            </>
          )}
          {task.answer.kind === "remainder" && (
            <>
              <div className="rem-fields">
                <button className={`math-input small${field === "q" ? " on" : ""}`} onClick={() => setField("q")} aria-label="Podíl">{input || "podíl"}</button>
                <span>zb.</span>
                <button className={`math-input small${field === "r" ? " on" : ""}`} onClick={() => setField("r")} aria-label="Zbytek">{rem || "zbytek"}</button>
              </div>
              <Keypad value={field === "q" ? input : rem} onChange={field === "q" ? setInput : setRem} onEnter={() => { if (field === "q" && input !== "") setField("r"); else if (input !== "" && rem !== "") submit(given()); }} />
            </>
          )}
          {task.choices && (
            <div className="choice-grid">{task.choices.map((c) => <button key={c} className="btn big choice" onClick={() => submit({ number: c })}>{c}</button>)}</div>
          )}
          {task.answer.kind === "compare" && (
            <div className="choice-grid three">{(["<", "=", ">"] as const).map((c) => <button key={c} className="btn big choice" onClick={() => submit({ compare: c })}>{c}</button>)}</div>
          )}
          {task.answer.kind === "bool" && (
            <div className="choice-grid two">
              <button className="btn big choice" onClick={() => submit({ bool: true })}>✓ Pravda</button>
              <button className="btn big choice" onClick={() => submit({ bool: false })}>✗ Lež</button>
            </div>
          )}
          {showHints && (
            <section className="hints">
              {task.hints.slice(0, hint).map((h, k) => <p key={k} className="hint-box"><span className="hint-step">{k + 1}.</span> {h}</p>)}
              <div className="row-tight wrap centered">
                {hint < task.hints.length && <button className="btn small ghost" onClick={() => setHint(hint + 1)}>{hint === 0 ? "Nápověda" : "Další nápověda"} ({hint + 1} z {task.hints.length})</button>}
                {dotsRows <= 10 && dotsCols <= 10 && Number.isInteger(dotsCols) && !op.r && <button className="btn small ghost" onClick={() => setDots(!dots)}>{dots ? "Skrýt tečky" : "Ukázat tečky"}</button>}
              </div>
              {dots && <Dots rows={dotsRows} cols={dotsCols} />}
            </section>
          )}
        </>
      )}

      {feedback && (
        <section className={`feedback ${feedback.ok ? "good" : "bad"}`} role="status">
          <strong>{feedback.ok ? (young ? "Výborně! ⭐" : "Správně") : "Ještě ne"}</strong>
          {!feedback.ok && <p>Tvoje odpověď: {feedback.given}. Správně je <b>{answerText(task)}</b>.</p>}
          {(learn || !feedback.ok) && <p className="explanation">💡 {task.explanation}</p>}
          {!feedback.ok && learn && dotsRows <= 10 && Number.isInteger(dotsCols) && !op.r && <Dots rows={dotsRows} cols={dotsCols} />}
          <button className="btn primary big" autoFocus onClick={() => advance()}>{i + 1 >= tasks.length ? "Dokončit" : "Další"}</button>
        </section>
      )}
    </main>
  );
}

function MathResults({ run, done, result, onAgain, onFix }: {
  run: MathRun; done: Done[];
  result: { badges: string[]; mastered: string[]; fixed: string[]; star: "none" | "won" | "had"; improvement: string | null; record: { now: number; prev: number } | null };
  onAgain: () => void; onFix: (facts: string[]) => void;
}) {
  const correct = done.filter((d) => d.correct).length;
  const independent = done.filter((d) => d.correct && d.hint === 0).length;
  const wrongFacts = [...new Set(done.filter((d) => !d.correct).map((d) => d.task.fact))];
  const corrected = new Set(done.filter((d) => d.correct && done.some((e) => e !== d && e.task.fact === d.task.fact && !e.correct && done.indexOf(e) < done.indexOf(d))).map((d) => d.task.fact));
  return (
    <main className="page results center-text math-results">
      <p className="stars" aria-hidden="true">{correct === done.length && done.length ? "🎉" : "💪"}</p>
      <h1>{run.mode === "timed" ? `Za ${run.secs} s: ${correct} správně` : `${correct} z ${done.length} správně`}</h1>
      <p className="muted">Samostatně bez nápovědy: {independent}</p>
      {corrected.size + result.fixed.length > 0 && <p className="corrected">Opravené chyby: {new Set([...corrected, ...result.fixed]).size} ✓</p>}
      {result.mastered.length > 0 && <p className="good">Nově zvládáš samostatně: {result.mastered.map(factLabel).join(", ")}</p>}
      {result.improvement && <p className="good">📈 {result.improvement}</p>}
      {result.record && (result.record.now > result.record.prev ? <p className="good">🏆 Nový osobní rekord: {result.record.now}{result.record.prev ? ` (dřív ${result.record.prev})` : ""}</p> : <p className="muted">Tvůj rekord: {result.record.prev}</p>)}
      {result.star === "won" && <p className="daily-star card">⭐ Dnešní hvězda je tvoje. Je za dokončenou výzvu.</p>}
      {result.star === "had" && <p className="muted">Dnešní hvězdu už máš.</p>}
      {result.badges.length > 0 && (
        <div className="badges new">
          {result.badges.map((id) => { const b = BADGES.find((x) => x.id === id)!; return <div key={id} className="badge on"><span className="badge-icon" aria-hidden="true">{b.icon}</span><b>Nový odznak: {b.name}</b><span className="muted small">{b.text}</span></div>; })}
        </div>
      )}
      {run.mode === "test" && done.length > 0 && (
        <ul className="review-list">
          {done.map((d, k) => <li key={k} className={d.correct ? "ok" : "ko"}>{d.task.text.replace("?", d.correct ? answerText(d.task) : "?")} {d.correct ? "✓" : <>– tvoje: <span className="bad">{d.given}</span>, správně <span className="good">{answerText(d.task)}</span></>}</li>)}
        </ul>
      )}
      <div className="stack">
        {wrongFacts.length > 0 && <button className="btn primary big" onClick={() => onFix(wrongFacts)}>Zopakovat chyby</button>}
        <button className="btn big" onClick={onAgain}>Nový trénink</button>
        <Link className="btn" to="/rozcvicka">Zpět na rozcvičku</Link>
      </div>
    </main>
  );
}
