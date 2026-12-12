// Mapa znalostí (ADR-022): skills of one child, their development and data-backed advice.
import { useEffect, useMemo, useState } from "react";
import type { AttemptDoc, SkillDoc } from "@sk/schema";
import { LEVELS, mathSkillRows, skillStats, weekSummary, type MathSkillRow, type MathState, type SkillStats, type SkillView } from "@sk/practice";
import { Link } from "react-router-dom";
import { loadMath, setMathChallenge } from "../../data/math";
import { useSession } from "../../session";
import { factLabel } from "../math/shared";
import { listSkills } from "../../data/skills";
import { listAttempts, type Topic } from "../../data/repo";
import { setStudentFocus } from "../../data/studio";
import { todayIso } from "../../data/rewards";
import { Modal } from "../../ui/Modal";
import { subjectMeta } from "../../ui/subjects";
import { plantIcon } from "../library/Garden";
import { ChildTabs, formatDate, useStudio } from "./Studio";

const NEED_TEXT: Record<string, string> = { problem: "potřebuje procvičit", due: "na řadě k opakování", new: "zatím nezkoušeno", learning: "v tréninku", fine: "v pořádku" };

type Filter = "all" | "practise" | "review" | "mastered" | "unverified";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Všechny dovednosti" }, { id: "practise", label: "Potřebuje procvičit" }, { id: "review", label: "Čeká na zopakování" },
  { id: "mastered", label: "Zvládnuto" }, { id: "unverified", label: "Zatím neověřeno" },
];
const passes = (f: Filter, need: string, level: number, answers: number, fewData: boolean) =>
  f === "all" || (f === "practise" && need === "problem") || (f === "review" && need === "due") || (f === "mastered" && level >= 3 && need !== "problem" && need !== "due") || (f === "unverified" && (answers === 0 || fewData));
const pct = (x: number | null) => (x === null ? "—" : `${Math.round(x * 100)} %`);

export function KnowledgeMap() {
  const { familyId, students, topics, childId, patchStudent } = useStudio();
  const { switchToChild } = useSession();
  const child = students.find((s) => s.id === childId) ?? students[0];
  const [skills, setSkills] = useState<SkillDoc[] | null>(null);
  const [math, setMath] = useState<MathState | null>(null);
  const [attempts, setAttempts] = useState<AttemptDoc[]>([]);
  const [open, setOpen] = useState<{ stats: SkillStats; topic: Topic } | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!child) return;
    setSkills(null); setMath(null); setNote("");
    listSkills(familyId, child.id).then(setSkills);
    loadMath(familyId, child.id).then(setMath);
    listAttempts(familyId, child.id).then(setAttempts, () => setAttempts([]));
  }, [familyId, child?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const today = todayIso();
  const mine = useMemo(() => (topics ?? []).filter((t) => child && t.studentIds.includes(child.id) && t.status === "approved" && (t.skills?.length ?? 0) > 0), [topics, child]);
  const withoutSkills = (topics ?? []).filter((t) => child && t.studentIds.includes(child.id) && t.status === "approved" && !(t.skills?.length)).length;
  const views = useMemo(() => {
    const byId = new Map((skills ?? []).map((k) => [k.skillId, k]));
    const out = new Map<string, { view: SkillView; topic: Topic }>();
    for (const t of mine) for (const k of t.skills ?? []) {
      if (out.has(k.id)) continue;
      const d = byId.get(k.id);
      out.set(k.id, { topic: t, view: { id: k.id, title: k.title, events: d?.events ?? [], level: d?.level ?? 0, peak: d?.peak ?? 0 } });
    }
    return out;
  }, [mine, skills]);
  const mathRows = useMemo(() => (math ? mathSkillRows(math, today) : []), [math, today]);
  const mathTried = mathRows.some((r) => r.answers > 0);
  const prompt = (key: string) => {
    const [tid, qid] = key.split("/");
    return topics?.find((t) => t.id === tid)?.questions.find((q) => q.id === qid)?.prompt;
  };
  const prereq = (id: string) => mine.flatMap((t) => t.skills ?? []).find((k) => k.id === id)?.prerequisites ?? [];
  const summary = weekSummary([...views.values()].map((v) => v.view), today, prereq, prompt);

  const prepare = async (skillId: string, topic: Topic) => {
    if (!child) return;
    const focus = { topicId: topic.id, mode: "learn" as const, setAt: new Date().toISOString(), skillId };
    await setStudentFocus(familyId, child.id, focus);
    patchStudent(child.id, { focus });
    setSent(skillId);
  };
  const assignMath = async (rows: MathSkillRow[], count = 15) => {
    if (!child || !rows.length) return;
    const cats = [...new Set(rows.map((r) => r.category))];
    const tables = [...new Set(rows.map((r) => r.table).filter((t): t is number => !!t))].sort((a, b) => a - b);
    const label = `${rows.map((r) => r.title).join(", ")} – ${count} příkladů.`;
    const c = { categories: cats, tables, count, mode: "practice", setAt: new Date().toISOString(), label };
    await setMathChallenge(familyId, child.id, c);
    patchStudent(child.id, { mathChallenge: c });
    setSent(rows.map((r) => r.id).join(","));
    return label;
  };
  /** "Procvičit" hands the device to the child: switch (no password, ADR-025) and open the practice. */
  const practiseNow = async (path: string, run?: object) => {
    if (!child) return;
    if (run) { try { sessionStorage.setItem("sk.math.run", JSON.stringify(run)); } catch { /* ignore */ } }
    try { sessionStorage.setItem("sk.afterSwitch", JSON.stringify({ studentId: child.id, path })); } catch { /* ignore */ }
    if (await switchToChild(child.id)) return; // the child app opens the path (StudentProvider)
    try { sessionStorage.removeItem("sk.afterSwitch"); } catch { /* ignore */ }
    setNote(`Pro přepnutí na ${child.displayName} bez hesla ulož jednou heslo dítěte v Nastavení (Přepínání na dítě bez hesla).`);
  };
  const mathRun = (r: MathSkillRow) => ({ settings: { categories: [r.category], tables: r.table ? [r.table] : [], bigUpTo: 10, difficulty: 2, formats: ["result"], count: 10 }, mode: "learn", onlyFacts: r.facts.filter((k) => k.startsWith("m") || k.startsWith("d")).length ? r.facts.filter((k) => !math?.facts[k] || math.facts[k]!.lvl < 4).slice(0, 10) : undefined });
  const weakTraining = async () => {
    const topicWeak = [...views.values()].map((v) => ({ v, st: skillStats(v.view, today) })).filter((x) => x.st.need === "problem").sort((a, b) => a.st.independent / Math.max(1, a.st.answers) - b.st.independent / Math.max(1, b.st.answers))[0];
    const mathWeak = mathRows.filter((r) => r.need === "problem").sort((a, b) => (a.independentRate ?? 0) - (b.independentRate ?? 0)).slice(0, 2);
    const done: string[] = [];
    if (topicWeak) { await prepare(topicWeak.v.view.id, topicWeak.v.topic); done.push(`Dnešní výzva: ${topicWeak.v.view.title}`); }
    else if (mathWeak.length) { const l = await assignMath(mathWeak); done.push(`Matematická výzva: ${l}`); }
    if (topicWeak && mathWeak.length) done.push(`Na matematiku: ${mathWeak.map((r) => r.title).join(", ")} (zadej tlačítkem u řádku, výzva je jedna denně)`);
    setNote(done.length ? `Připraveno ✓ ${done.join(" · ")}` : "Data zatím neukazují žádnou slabší dovednost.");
  };

  if (!child) return <main className="page"><p className="muted">Zatím tu nejsou žádné děti.</p></main>;
  const bySubject = new Map<string, Map<string, { stats: SkillStats; topic: Topic }[]>>();
  for (const { view, topic } of views.values()) {
    const s = bySubject.get(topic.subject) ?? new Map();
    s.set(topic.id, [...(s.get(topic.id) ?? []), { stats: skillStats(view, today), topic }]);
    bySubject.set(topic.subject, s);
  }
  const empty = skills !== null && math !== null && views.size === 0 && !mathTried;
  const lastWrong = (s: SkillStats) => (s.repeatedWrong[0] ? `${prompt(s.repeatedWrong[0].q) ?? s.repeatedWrong[0].q} (${s.repeatedWrong[0].times}×)` : "—");

  return (
    <main className="page knowledge-map">
      <h1>Mapa znalostí</h1>
      <ChildTabs />
      {skills === null || math === null ? (
        <p className="muted">Načítám…</p>
      ) : empty ? (
        <section className="card stack empty-actions">
          <p>{child.displayName} zatím nemá v mapě žádné dovednosti. Mapa se plní z témat s dovednostmi a z Matematické rozcvičky.</p>
          <div className="row-tight wrap">
            <Link className="btn primary" to="/dovednosti">Doplnit dovednosti ke stávajícím tématům</Link>
            <button className="btn" onClick={() => void practiseNow("/rozcvicka")}>Otevřít matematické procvičování</button>
            <Link className="btn" to="/import">Importovat nové učivo</Link>
          </div>
          {note && <p className="muted small">{note}</p>}
        </section>
      ) : (
        <>
          {withoutSkills > 0 && <p className="muted small">{withoutSkills} {withoutSkills === 1 ? "téma zatím nemá" : "témat zatím nemá"} dovednosti. <Link to="/dovednosti">Doplnit dovednosti</Link></p>}
          {views.size > 0 && (
            <section className="km-summary">
              <div className="card">
                <h2 className="section-title">Co se tento týden podařilo</h2>
                <p className="muted small">{summary.answersThisWeek} odpovědí, z toho {summary.independentThisWeek} správně samostatně.</p>
                {summary.grew.length ? <ul className="plain">{summary.grew.map((g) => <li key={g.title}>{g.title}: {LEVELS[g.from]!.icon} → {LEVELS[g.to]!.icon} {LEVELS[g.to]!.name}</li>)}</ul> : <p className="muted small">Žádná dovednost tento týden nepovyrostla.</p>}
              </div>
              <div className="card">
                <h2 className="section-title">Co potřebuje procvičit</h2>
                {summary.practise.length ? <ul className="plain">{summary.practise.map((p) => <li key={p.id}><b>{p.title}</b> <span className="muted small">– {p.why}</span></li>)}</ul> : <p className="muted small">Nic naléhavého.</p>}
              </div>
              <div className="card">
                <h2 className="section-title">S čím může rodič pomoci</h2>
                {summary.help.length ? <ul className="plain">{summary.help.map((h, i) => <li key={i}>{h}</li>)}</ul> : <p className="muted small">Data zatím neukazují nic, s čím by bylo potřeba pomoct.</p>}
              </div>
            </section>
          )}
          <div className="row-between wrap">
            <div className="chips">{FILTERS.map((f) => <button key={f.id} className={`chip${filter === f.id ? " on" : ""}`} onClick={() => setFilter(f.id)}>{f.label}</button>)}</div>
            <button className="btn primary small" onClick={() => void weakTraining()}>⚡ Trénink ze slabších dovedností</button>
          </div>
          {note && <p className="muted small">{note}</p>}

          {[...bySubject.entries()].map(([subject, byTopic]) => {
            const m = subjectMeta(subject);
            const groups = [...byTopic.entries()].map(([tid, list]) => [tid, list.filter(({ stats: s }) => passes(filter, s.need, s.level, s.answers, s.fewData))] as const).filter(([, l]) => l.length);
            if (!groups.length) return null;
            return (
              <section key={subject} className="stack">
                <h2><span aria-hidden="true">{m.icon}</span> {m.label}</h2>
                {groups.map(([tid, list]) => (
                  <div key={tid} className="table-wrap">
                    <table className="data km-table">
                      <caption>{list[0]!.topic.title}</caption>
                      <thead><tr><th>Dovednost</th><th>Úroveň</th><th>Otázek</th><th>Samostatně</th><th>Vývoj</th><th>Naposledy</th><th>Opakovat</th><th>Nejčastější chyba</th><th></th></tr></thead>
                      <tbody>
                        {list.map(({ stats: s, topic }) => (
                          <tr key={s.id} className={`need-${s.need}`}>
                            <td><button className="link-btn" onClick={() => setOpen({ stats: s, topic })}><b>{s.title}</b></button><br /><span className="muted small">{NEED_TEXT[s.need]}</span></td>
                            <td>{plantIcon(subject, s.peak)} {s.answers ? s.levelName : "—"}{s.fewData ? <span className="muted small"> (málo údajů)</span> : ""}</td>
                            <td>{s.answers}</td>
                            <td>{s.answers ? pct(s.independent / s.answers) : "—"}</td>
                            <td><Trend points={s.trend} /></td>
                            <td>{s.last ? formatDate(s.last) : "—"}</td>
                            <td>{s.nextReview ? (s.nextReview <= today ? "teď" : formatDate(s.nextReview)) : "—"}</td>
                            <td className="small">{lastWrong(s)}</td>
                            <td className="row-actions">
                              <button className="btn small" onClick={() => { const ids = topic.questions.filter((q) => q.skillId === s.id).slice(0, 5).map((q) => q.id); void practiseNow(`/tema/${topic.id}/kviz/learn?n=${ids.length}&plan=${ids.join(",")}`); }}>Procvičit</button>
                              <button className="btn small ghost" onClick={() => void prepare(s.id, topic)}>{sent === s.id || child.focus?.skillId === s.id ? "Zadáno ✓" : "Zadat dítěti"}</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </section>
            );
          })}

          {(() => {
            // Untried math skills only under "Zatím neověřeno" (the list would be long otherwise).
            const rows = mathRows.filter((r) => (filter === "unverified" || r.answers > 0) && passes(filter, r.need, r.level, r.answers, r.answers > 0 && r.tried < 3));
            const hidden = filter === "all" ? mathRows.filter((r) => r.answers === 0).length : 0;
            if (!rows.length) return null;
            const groups = ["Malá násobilka", "Velká násobilka", "Dělení", "Další kategorie"].map((g) => [g, rows.filter((r) => r.group === g)] as const).filter(([, l]) => l.length);
            return (
              <section className="stack">
                <h2>🧮 Matematická rozcvička</h2>
                {hidden > 0 && <p className="muted small">Dalších {hidden} matematických dovedností zatím nevyzkoušeno (filtr „Zatím neověřeno“).</p>}
                {groups.map(([g, list]) => (
                  <div key={g} className="table-wrap">
                    <table className="data km-table">
                      <caption>{g}</caption>
                      <thead><tr><th>Dovednost</th><th>Úroveň</th><th>Odpovědí</th><th>Samostatně</th><th>Vývoj</th><th>Naposledy</th><th>Opakovat</th><th>Nejčastější chyby</th><th></th></tr></thead>
                      <tbody>
                        {list.map((r) => (
                          <tr key={r.id} className={`need-${r.need}`}>
                            <td><b>{r.title}</b><br /><span className="muted small">{NEED_TEXT[r.need]} · vyzkoušeno {r.tried}/{r.total}</span></td>
                            <td>{plantIcon("matematika", r.level)} {r.answers ? LEVELS[r.level]!.name : "—"}</td>
                            <td>{r.answers}</td>
                            <td>{pct(r.independentRate)}</td>
                            <td><Trend points={r.trend} /></td>
                            <td>{r.last ? formatDate(r.last) : "—"}</td>
                            <td>{r.nextReview ? (r.nextReview <= today ? "teď" : formatDate(r.nextReview)) : "—"}</td>
                            <td className="small">{r.errors.length ? r.errors.map((e) => `${factLabel(e.fact)}${e.answers.length ? ` (${e.answers.join(", ")})` : ""}`).join("; ") : "—"}</td>
                            <td className="row-actions">
                              <button className="btn small" onClick={() => void practiseNow("/rozcvicka/trenink", mathRun(r))}>Procvičit</button>
                              <button className="btn small ghost" onClick={() => void assignMath([r])}>{sent?.split(",").includes(r.id) ? "Zadáno ✓" : "Zadat dítěti"}</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </section>
            );
          })()}
        </>
      )}
      {open && (
        <SkillDetail
          stats={open.stats}
          topic={open.topic}
          attempts={attempts}
          prompt={prompt}
          skillTitle={(id) => views.get(id)?.view.title ?? id}
          childName={child.displayName}
          sent={sent === open.stats.id || child.focus?.skillId === open.stats.id}
          onPrepare={() => void prepare(open.stats.id, open.topic)}
          onClose={() => setOpen(null)}
        />
      )}
    </main>
  );
}

/** Small bars: weekly success (height) and number of answers (label). */
function Trend({ points }: { points: { from: string; answers: number; rate: number | null }[] }) {
  return (
    <span className="trend" aria-label={points.map((p) => (p.rate === null ? "bez odpovědí" : `${Math.round(p.rate * 100)} %`)).join(", ")}>
      {points.map((p) => (
        <span key={p.from} className="trend-bar" title={`od ${formatDate(p.from)}: ${p.answers} odpovědí${p.rate !== null ? `, ${Math.round(p.rate * 100)} %` : ""}`} style={{ height: p.rate === null ? "2px" : `${Math.max(4, p.rate * 24)}px`, opacity: p.rate === null ? 0.3 : 1 }} />
      ))}
    </span>
  );
}

function SkillDetail({ stats: s, topic, attempts, prompt, childName, sent, onPrepare, onClose, skillTitle }: {
  stats: SkillStats; topic: Topic; attempts: AttemptDoc[]; prompt: (k: string) => string | undefined; childName: string; sent: boolean; onPrepare: () => void; onClose: () => void; skillTitle: (id: string) => string;
}) {
  const qs = topic.questions.filter((q) => q.skillId === s.id);
  // Last wrong answers of this skill's questions, from the attempts (what the child actually wrote).
  const ids = new Set(qs.map((q) => q.id));
  const wrong = attempts
    .filter((a) => a.topicId === topic.id)
    .flatMap((a) => a.answers.filter((x) => ids.has(x.questionId) && x.outcome === "incorrect").map((x) => ({ ...x, at: a.finishedAt })))
    .slice(0, 8);
  const pre = topic.skills?.find((k) => k.id === s.id)?.prerequisites ?? [];
  return (
    <Modal title={s.title} onClose={onClose}>
      <div className="stack">
        <p><b>{LEVELS[s.level]!.icon} {s.answers ? s.levelName : "Zatím nezkoušeno"}</b>{s.peak > s.level ? ` (nejvýš ${LEVELS[s.peak]!.name})` : ""} · {NEED_TEXT[s.need]}</p>
        <p className="muted small">Odpovědí v historii: {s.answers}, správně samostatně: {s.independent}, s nápovědou: {Math.round(s.hintShare * 100)} %. {s.nextReview ? `Další opakování: ${s.nextReview <= todayIso() ? "teď" : formatDate(s.nextReview)}.` : ""}</p>
        {pre.length > 0 && <p className="muted small">Navazuje na: {pre.map((id) => skillTitle(id)).join(", ")}</p>}
        {s.repeatedWrong.length > 0 && (
          <>
            <h3>Opakovaně chybné otázky</h3>
            <ul className="plain">{s.repeatedWrong.slice(0, 5).map((w) => <li key={w.q}>„{prompt(w.q) ?? w.q}“ – {w.times}×</li>)}</ul>
          </>
        )}
        {wrong.length > 0 && (
          <>
            <h3>Poslední chybné odpovědi</h3>
            <ul className="plain small">{wrong.map((w, i) => <li key={i}>{w.prompt} → <span className="bad">{w.response || "—"}</span> (správně {w.expected})</li>)}</ul>
          </>
        )}
        <h3>Otázky dovednosti ({qs.length})</h3>
        <ul className="plain small">{qs.slice(0, 12).map((q) => <li key={q.id}>{q.prompt}{q.diagnostic ? " · kontrolní" : ""}{q.variantOf ? " · podobný příklad" : ""}</li>)}</ul>
        {sent ? (
          <p className="good">✓ Připraveno. {childName} uvidí krátký trénink jako Dnešní výzvu.</p>
        ) : (
          <button className="btn primary" disabled={!qs.length} onClick={onPrepare}>Připravit krátkou výzvu na tuto dovednost</button>
        )}
      </div>
    </Modal>
  );
}
