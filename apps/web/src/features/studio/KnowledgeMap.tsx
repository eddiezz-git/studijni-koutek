// Mapa znalostí (ADR-022): skills of one child, their development and data-backed advice.
import { useEffect, useMemo, useState } from "react";
import type { AttemptDoc, SkillDoc } from "@sk/schema";
import { LEVELS, skillStats, weekSummary, type SkillStats, type SkillView } from "@sk/practice";
import { listSkills } from "../../data/skills";
import { listAttempts, type Topic } from "../../data/repo";
import { setStudentFocus } from "../../data/studio";
import { todayIso } from "../../data/rewards";
import { Modal } from "../../ui/Modal";
import { subjectMeta } from "../../ui/subjects";
import { plantIcon } from "../library/Garden";
import { ChildTabs, formatDate, useStudio } from "./Studio";

const NEED_TEXT: Record<string, string> = { problem: "potřebuje procvičit", due: "na řadě k opakování", new: "zatím nezkoušeno", learning: "v tréninku", fine: "v pořádku" };

export function KnowledgeMap() {
  const { familyId, students, topics, childId, patchStudent } = useStudio();
  const child = students.find((s) => s.id === childId) ?? students[0];
  const [skills, setSkills] = useState<SkillDoc[] | null>(null);
  const [attempts, setAttempts] = useState<AttemptDoc[]>([]);
  const [open, setOpen] = useState<{ stats: SkillStats; topic: Topic } | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  useEffect(() => {
    if (!child) return;
    setSkills(null);
    listSkills(familyId, child.id).then(setSkills);
    listAttempts(familyId, child.id).then(setAttempts, () => setAttempts([]));
  }, [familyId, child?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const today = todayIso();
  const mine = useMemo(() => (topics ?? []).filter((t) => child && t.studentIds.includes(child.id) && t.status === "approved" && (t.skills?.length ?? 0) > 0), [topics, child]);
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

  if (!child) return <main className="page"><p className="muted">Zatím tu nejsou žádné děti.</p></main>;
  const bySubject = new Map<string, Map<string, { stats: SkillStats; topic: Topic }[]>>();
  for (const { view, topic } of views.values()) {
    const s = bySubject.get(topic.subject) ?? new Map();
    s.set(topic.id, [...(s.get(topic.id) ?? []), { stats: skillStats(view, today), topic }]);
    bySubject.set(topic.subject, s);
  }

  return (
    <main className="page knowledge-map">
      <h1>Mapa znalostí</h1>
      <ChildTabs />
      {skills === null ? (
        <p className="muted">Načítám…</p>
      ) : views.size === 0 ? (
        <p className="empty-box">{child.displayName} zatím nemá témata s dovednostmi. Přidej dovednosti v detailu tématu nebo importuj balíček s dovednostmi.</p>
      ) : (
        <>
          <section className="km-summary">
            <div className="card">
              <h2 className="section-title">Co se tento týden podařilo</h2>
              <p className="muted small">{summary.answersThisWeek} odpovědí, z toho {summary.independentThisWeek} správně samostatně.</p>
              {summary.grew.length ? (
                <ul className="plain">{summary.grew.map((g) => <li key={g.title}>{g.title}: {LEVELS[g.from]!.icon} → {LEVELS[g.to]!.icon} {LEVELS[g.to]!.name}</li>)}</ul>
              ) : <p className="muted small">Žádná dovednost tento týden nepovyrostla.</p>}
            </div>
            <div className="card">
              <h2 className="section-title">Co potřebuje procvičit</h2>
              {summary.practise.length ? (
                <ul className="plain">{summary.practise.map((p) => <li key={p.id}><b>{p.title}</b> <span className="muted small">– {p.why}</span></li>)}</ul>
              ) : <p className="muted small">Nic naléhavého.</p>}
            </div>
            <div className="card">
              <h2 className="section-title">S čím může rodič pomoci</h2>
              {summary.help.length ? <ul className="plain">{summary.help.map((h, i) => <li key={i}>{h}</li>)}</ul> : <p className="muted small">Data zatím neukazují nic, s čím by bylo potřeba pomoct.</p>}
            </div>
          </section>

          {[...bySubject.entries()].map(([subject, byTopic]) => {
            const m = subjectMeta(subject);
            return (
              <section key={subject} className="stack">
                <h2><span aria-hidden="true">{m.icon}</span> {m.label}</h2>
                {[...byTopic.entries()].map(([tid, list]) => (
                  <div key={tid} className="table-wrap">
                    <table className="data km-table">
                      <caption>{list[0]!.topic.title}</caption>
                      <thead><tr><th>Dovednost</th><th>Úroveň</th><th>Vývoj (4 týdny)</th><th>Samostatně</th><th>Nápověda</th><th>Opakované chyby</th><th>Naposledy</th><th>Další opakování</th></tr></thead>
                      <tbody>
                        {list.map(({ stats: s, topic }) => (
                          <tr key={s.id} className={`need-${s.need}`} onClick={() => setOpen({ stats: s, topic })} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && setOpen({ stats: s, topic })}>
                            <td><b>{s.title}</b><br /><span className="muted small">{NEED_TEXT[s.need]}</span></td>
                            <td>{plantIcon(subject, s.peak)} {s.answers ? s.levelName : "—"}{s.fewData ? <span className="muted small"> (málo údajů)</span> : ""}</td>
                            <td><Trend points={s.trend} /></td>
                            <td>{s.independent}</td>
                            <td>{s.answers ? `${Math.round(s.hintShare * 100)} %` : "—"}</td>
                            <td>{s.repeatedWrong.length || "—"}</td>
                            <td>{s.last ? formatDate(s.last) : "—"}</td>
                            <td>{s.nextReview ? (s.nextReview <= today ? "teď" : formatDate(s.nextReview)) : "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </section>
            );
          })}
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
