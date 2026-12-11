import { useMemo, useState } from "react";
import { gradeAverage, markValue } from "@sk/schema";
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

export function MarkBadge({ mark, summary = false }: { mark: string; summary?: boolean }) {
  const short = mark.length > 6 ? mark.slice(0, 5) + "…" : mark;
  return <span className={`mark ${markTone(mark)} ${summary ? "summary" : ""}`} title={mark}>{short}</span>;
}

/** Grades of one child: overall average, subject cards and a detailed list. */
export function GradesView({ grades }: { grades: Grade[] }) {
  const [subject, setSubject] = useState("");
  const subjects = useMemo(() => {
    const m = new Map<string, Grade[]>();
    grades.forEach((g) => m.set(g.subject, [...(m.get(g.subject) ?? []), g]));
    return [...m.entries()].sort((a, b) => subjectMeta(a[0]).label.localeCompare(subjectMeta(b[0]).label, "cs"));
  }, [grades]);
  const overall = gradeAverage(grades);
  const visible = subject ? grades.filter((g) => g.subject === subject) : grades;

  if (!grades.length) return <p className="empty-box">Zatím žádné známky. Rodič je stáhne z Edookitu.</p>;

  return (
    <div className="stack">
      <div className="stat-row">
        <div className="stat good"><strong>🏅 Ø {formatAverage(overall.average)}</strong><span>vážený průměr ({overall.count}×)</span></div>
        <div className="stat"><strong>{grades.length}</strong><span>hodnocení celkem</span></div>
        <div className="stat"><strong>{subjects.length}</strong><span>předmětů</span></div>
      </div>

      <div className="subject-grades">
        {subjects.map(([s, list]) => {
          const avg = gradeAverage(list);
          return (
            <button key={s} className={`subject-card ${subject === s ? "on" : ""}`} onClick={() => setSubject(subject === s ? "" : s)} aria-pressed={subject === s}>
              <div className="row-between"><SubjectChip subject={s} /><strong className="avg">Ø {formatAverage(avg.average)}</strong></div>
              <div className="marks">
                {[...list].reverse().map((g) => <MarkBadge key={g.id} mark={g.mark} summary={g.category === "summary"} />)}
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
            <tr><th>Datum</th><th>Předmět</th><th>Téma</th><th>Druh</th><th className="center-cell">Známka</th><th className="center-cell">Váha</th><th>Poznámka</th><th>Učitel</th></tr>
          </thead>
          <tbody>
            {visible.map((g) => (
              <tr key={g.id} className={g.category === "summary" ? "summary-row" : ""}>
                <td className="nowrap">{czDate(g.date)}</td>
                <td><SubjectChip subject={g.subject} /></td>
                <td>{g.title || "—"}</td>
                <td className="muted small">{g.categoryLabel ?? g.category}</td>
                <td className="center-cell"><MarkBadge mark={g.mark} summary={g.category === "summary"} /></td>
                <td className="center-cell">{g.weight ?? "–"}</td>
                <td className="small">{g.note ?? ""}</td>
                <td className="muted small nowrap">{g.teacher ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">Průměr je vážený podle váhy známky. Souhrnná hodnocení (čtvrtletí, pololetí) a hodnocení bez čísla se do průměru nepočítají.</p>
    </div>
  );
}
