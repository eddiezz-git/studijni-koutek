import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { download, exportTopicsAsPackage } from "../../data/studio";
import { subjectLabel } from "../library/student";
import { STATUS_LABEL, formatDate, useStudio } from "./Studio";

export function TopicsPage() {
  const { topics, students, studentName } = useStudio();
  const [status, setStatus] = useState("");
  const [student, setStudent] = useState("");
  const [search, setSearch] = useState("");

  const visible = useMemo(
    () =>
      (topics ?? []).filter(
        (t) =>
          (!status || t.status === status) &&
          (!student || t.studentIds.includes(student)) &&
          (!search || `${t.title} ${t.subject}`.toLowerCase().includes(search.toLowerCase())),
      ),
    [topics, status, student, search],
  );

  return (
    <main className="page">
      <header className="row-between">
        <h1>Učivo</h1>
        <div className="row-tight">
          <Link to="/import" className="btn primary small">Importovat</Link>
          <button className="btn small" disabled={!visible.length} onClick={() => download(`ucivo-${new Date().toISOString().slice(0, 10)}.json`, exportTopicsAsPackage(visible))}>
            Export zobrazených
          </button>
        </div>
      </header>
      <div className="filters">
        <input type="search" placeholder="Hledat téma" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Hledat téma" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Stav">
          <option value="">Všechny stavy</option>
          <option value="draft">Ke schválení</option>
          <option value="approved">Schváleno</option>
          <option value="archived">Archiv</option>
        </select>
        <select value={student} onChange={(e) => setStudent(e.target.value)} aria-label="Dítě">
          <option value="">Všechny děti</option>
          {students.map((s) => <option key={s.id} value={s.id}>{s.displayName}</option>)}
        </select>
      </div>
      {topics === null && <p className="muted">Načítám…</p>}
      {topics?.length === 0 && <p className="muted">Zatím žádné učivo. Začni importem balíčku z Claude.</p>}
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Téma</th>
              <th>Předmět</th>
              <th>Dítě</th>
              <th>Písemka</th>
              <th className="num">Otázky</th>
              <th>Stav</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((t) => (
              <tr key={t.id}>
                <td><Link to={`/ucivo/${t.id}`}>{t.title}</Link></td>
                <td>{subjectLabel(t.subject)}</td>
                <td>{t.studentIds.map(studentName).join(", ") || "—"}</td>
                <td>{formatDate(t.examRef?.date) || "—"}</td>
                <td className="num">{t.questions.length}</td>
                <td><span className={`status ${t.status}`}>{STATUS_LABEL[t.status]}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
