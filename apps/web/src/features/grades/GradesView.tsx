import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { gradeAverage, markValue, suggestTopicForGrade } from "@sk/schema";
import type { Topic } from "../../data/repo";
import type { Grade } from "../../data/school";
import { SubjectChip, subjectMeta } from "../../ui/subjects";

export function formatAverage(avg: number | null): string {
  return avg === null ? "–" : avg.toFixed(2).replace(".", ",");
}

function czDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${Number(d)}. ${Number(m)}. ${y}`;
}

/** Colour class of a mark: 1 green … 5 red, text marks grey. */
function markTone(mark: string): string {
  const v = markValue(mark);
  if (v === null) return "m-text";
  return `m-${Math.round(v)}`;
}

export function MarkBadge({ mark, summary = false, neutral = false }: { mark: string; summary?: boolean; neutral?: boolean }) {
  const short = mark.length > 6 ? mark.slice(0, 5) + "…" : mark;
  return <span className={`mark ${neutral ? "m-neutral" : markTone(mark)} ${summary ? "summary" : ""}`} title={mark}>{short}</span>;
}

interface GradeLink {
  topic: Topic;
  /** confirmed by the parent or the same written test; otherwise only a suggestion */
  sure: boolean;
}

/** Topic to practise for a grade: parent's link, same exam, or a text suggestion. */
export function gradeLink(g: Grade, topics: Topic[]): GradeLink | null {
  if (g.topicId) {
    const t = topics.find((x) => x.id === g.topicId);
    return t ? { topic: t, sure: true } : null;
  }
  const s = suggestTopicForGrade(g, topics.map((t) => ({ id: t.id, subject: t.subject, title: t.title, description: t.description, examRef: t.examRef })));
  const t = s && topics.find((x) => x.id === s.topicId);
  return t ? { topic: t, sure: s!.reason === "exam" } : null;
}

type Mode =
  | { kind: "child" }
  | { kind: "parent"; onLink: (grade: Grade, topicId: string | null) => Promise<void>; recommendedId?: string; onRecommend?: (grade: Grade, topic: Topic) => void; onCancel?: () => void };

/** Grades of one child: overall average, subject cards and a detailed list. */
export function GradesView({ grades, topics = [], mode = { kind: "child" } }: { grades: Grade[]; topics?: Topic[]; mode?: Mode }) {
  const [subject, setSubject] = useState("");
  const subjects = useMemo(() => {
    const m = new Map<string, Grade[]>();
    grades.forEach((g) => m.set(g.subject, [...(m.get(g.subject) ?? []), g]));
    return [...m.entries()].sort((a, b) => subjectMeta(a[0]).label.localeCompare(subjectMeta(b[0]).label, "cs"));
  }, [grades]);
  const overall = gradeAverage(grades);
  const visible = subject ? grades.filter((g) => g.subject === subject) : grades;
  const links = useMemo(() => new Map(grades.map((g) => [g.id, gradeLink(g, topics)])), [grades, topics]);
  // The child sees marks in one neutral colour and no averages (ADR-017).
  const child = mode.kind === "child";
  const showPractice = mode.kind === "parent" || [...links.values()].some((l) => l?.sure);

  if (!grades.length) return <p className="empty-box">Zatím žádné známky. Rodič je stáhne z Edookitu.</p>;

  return (
    <div className="stack">
      {!child && <div className="stat-row">
        <div className="stat good"><strong>🏅 Ø {formatAverage(overall.average)}</strong><span>vážený průměr ({overall.count}×)</span></div>
        <div className="stat"><strong>{grades.length}</strong><span>hodnocení celkem</span></div>
        <div className="stat"><strong>{subjects.length}</strong><span>předmětů</span></div>
      </div>}

      <div className="subject-grades">
        {subjects.map(([s, list]) => {
          const avg = gradeAverage(list);
          return (
            <button key={s} className={`subject-card ${subject === s ? "on" : ""}`} onClick={() => setSubject(subject === s ? "" : s)} aria-pressed={subject === s}>
              <div className="row-between"><SubjectChip subject={s} />{!child && <strong className="avg">Ø {formatAverage(avg.average)}</strong>}</div>
              <div className="marks">
                {[...list].reverse().map((g) => <MarkBadge key={g.id} mark={g.mark} summary={g.category === "summary"} neutral={child} />)}
              </div>
            </button>
          );
        })}
      </div>

      <div className="row-between">
        <h2 className="section-title">{subject ? subjectMeta(subject).label : "Všechna hodnocení"}</h2>
        {subject && <button className="btn small" onClick={() => setSubject("")}>Zobrazit vše</button>}
      </div>
      <div className="table-wrap">
        <table className="data grades">
          <thead>
            <tr><th>Datum</th><th>Předmět</th><th>Téma</th><th>Druh</th><th className="center-cell">Známka</th><th className="center-cell">Váha</th><th>Poznámka</th><th>Učitel</th>{showPractice && <th>Procvičit</th>}</tr>
          </thead>
          <tbody>
            {visible.map((g) => (
              <tr key={g.id} className={g.category === "summary" ? "summary-row" : ""}>
                <td className="nowrap">{czDate(g.date)}</td>
                <td><SubjectChip subject={g.subject} /></td>
                <td>{g.title || "—"}</td>
                <td className="muted small">{g.categoryLabel ?? g.category}</td>
                <td className="center-cell"><MarkBadge mark={g.mark} summary={g.category === "summary"} neutral={child} /></td>
                <td className="center-cell">{g.weight ?? "–"}</td>
                <td className="small">{g.note ?? ""}</td>
                <td className="muted small nowrap">{g.teacher ?? ""}</td>
                {showPractice && (
                  <td>{mode.kind === "parent" ? <ParentLinkCell grade={g} link={links.get(g.id) ?? null} topics={topics} onLink={mode.onLink} recommended={mode.recommendedId === g.id} onRecommend={mode.onRecommend} onCancel={mode.onCancel} /> : <PracticeButton grade={g} link={links.get(g.id) ?? null} />}</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">Průměr je vážený podle váhy známky. Souhrnná hodnocení (čtvrtletí, pololetí) a hodnocení bez čísla se do průměru nepočítají.</p>
    </div>
  );
}

function PracticeButton({ grade, link }: { grade: Grade; link: GradeLink | null }) {
  if (!link?.sure) return null;
  const weak = (markValue(grade.mark) ?? 0) >= 2.5;
  return (
    <Link to={`/tema/${link.topic.id}?tab=practice`} className={`btn small ${weak ? "primary" : ""} nowrap`} title={link.topic.title}>
      🔁 Procvičit
    </Link>
  );
}

function ParentLinkCell({ grade, link, topics, onLink, recommended, onRecommend, onCancel }: { grade: Grade; link: GradeLink | null; topics: Topic[]; onLink: (g: Grade, topicId: string | null) => Promise<void>; recommended?: boolean; onRecommend?: (g: Grade, t: Topic) => void; onCancel?: () => void }) {
  const [busy, setBusy] = useState(false);
  const run = async (topicId: string | null) => {
    setBusy(true);
    try {
      await onLink(grade, topicId);
    } finally {
      setBusy(false);
    }
  };
  const sameSubject = topics.filter((t) => t.subject === grade.subject);
  if (link?.sure) {
    return (
      <span className="link-cell">
        <span className="linked" title={grade.topicId ? "propojeno ručně" : "stejná písemka v Edookitu"}>🔗 {link.topic.title}</span>
        {grade.topicId && !recommended && <button className="link-btn small" disabled={busy} onClick={() => run(null)}>Odpojit</button>}
        {recommended ? (
          <span className="recommended-tag">⭐ Doporučeno dítěti <button className="link-btn small" onClick={onCancel}>Zrušit</button></span>
        ) : (
          onRecommend && <button className="btn small" onClick={() => onRecommend(grade, link.topic)}>Doporučit dítěti k procvičení</button>
        )}
      </span>
    );
  }
  return (
    <span className="link-cell">
      {link && (
        <span className="suggest">
          💡 {link.topic.title}
          <button className="btn small" disabled={busy} onClick={() => run(link.topic.id)}>Propojit</button>
        </span>
      )}
      {sameSubject.length > 0 && (
        <select
          aria-label="Propojit s tématem"
          value=""
          disabled={busy}
          onChange={(e) => e.target.value && run(e.target.value)}
        >
          <option value="">{link ? "jiné téma…" : "propojit s…"}</option>
          {sameSubject.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
        </select>
      )}
    </span>
  );
}
