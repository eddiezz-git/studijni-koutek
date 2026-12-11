import { useEffect, useMemo, useState } from "react";
import { validateSchoolPackageText, type SchoolPackage } from "@sk/schema";
import type { Student } from "../../data/repo";
import { diffGrades, importGrades, listGrades, type Grade } from "../../data/school";
import { Modal } from "../../ui/Modal";
import { GradesView } from "../grades/GradesView";
import { useStudio } from "./Studio";

const NAMES_KEY = "sk.edookitNames";

function loadNames(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(NAMES_KEY) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
}

/** Stable pseudonyms for the exchange file: students sorted by id → student-a, student-b … */
export function pseudonyms(students: Student[]): Map<string, string> {
  return new Map([...students].sort((a, b) => a.id.localeCompare(b.id)).map((s, i) => [s.id, `student-${String.fromCharCode(97 + i)}`]));
}

export function GradesPage() {
  const { familyId, students } = useStudio();
  const [current, setCurrent] = useState("");
  const [grades, setGrades] = useState<Grade[] | null>(null);
  const [open, setOpen] = useState(false);
  const [reload, setReload] = useState(0);
  const studentId = current || students[0]?.id || "";

  useEffect(() => {
    if (!studentId) return;
    setGrades(null);
    listGrades(familyId, studentId).then(setGrades);
  }, [familyId, studentId, reload]);

  const lastImport = grades?.reduce<string>((m, g) => (g.importedAt > m ? g.importedAt : m), "");

  return (
    <main className="page wide">
      <div className="row-between">
        <h1>Známky</h1>
        <button className="btn primary" onClick={() => setOpen(true)} disabled={!students.length}>⬇️ Stáhnout známky z Edookitu</button>
      </div>
      <div className="seg-tabs" role="tablist" aria-label="Dítě">
        {students.map((s) => (
          <button key={s.id} role="tab" aria-selected={studentId === s.id} className={studentId === s.id ? "on" : ""} onClick={() => setCurrent(s.id)}>
            {s.avatar ?? "🙂"} {s.displayName}
          </button>
        ))}
      </div>
      {lastImport && <p className="muted small">Naposledy staženo {new Date(lastImport).toLocaleString("cs-CZ", { dateStyle: "short", timeStyle: "short" })}. Děti známky jen vidí, stahuje je rodič.</p>}
      {grades === null ? <p className="muted">Načítám…</p> : <GradesView grades={grades} />}
      {open && (
        <ImportDialog
          familyId={familyId}
          students={students}
          onClose={() => setOpen(false)}
          onDone={() => setReload((n) => n + 1)}
        />
      )}
    </main>
  );
}

interface Plan {
  pseudonym: string;
  grade: number;
  grades: SchoolPackage["students"][number]["grades"];
  studentId: string;
  diff?: { added: number; changed: number; same: number };
}

function ImportDialog({ familyId, students, onClose, onDone }: { familyId: string; students: Student[]; onClose: () => void; onDone: () => void }) {
  const [names, setNames] = useState<Record<string, string>>(() => {
    const stored = loadNames();
    return Object.fromEntries(students.map((s) => [s.id, stored[s.id] ?? s.displayName]));
  });
  const codes = useMemo(() => pseudonyms(students), [students]);
  const [copied, setCopied] = useState(false);
  const [text, setText] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");

  const children = students.map((s) => `{ "student": "${names[s.id] ?? s.displayName}", "pseudonym": "${codes.get(s.id)}", "grade": ${s.grade} }`);
  const prompt = `Stáhni známky z Edookitu pro Studijní koutek. Použij nástroj portal_grades_export s parametrem children: [${children.join(", ")}]. Nic v Edookitu neměň. Na konci mi napiš cestu k vytvořenému souboru a počet známek u každého dítěte.`;

  const saveNames = (next: Record<string, string>) => {
    setNames(next);
    try {
      localStorage.setItem(NAMES_KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable */
    }
  };

  const check = async (raw: string) => {
    setDone("");
    const r = validateSchoolPackageText(raw);
    if (!r.ok) {
      setErrors(r.errors.slice(0, 8).map((e) => (e.path ? `${e.path}: ${e.message}` : e.message)));
      setPlans(null);
      return;
    }
    setErrors([]);
    const byCode = new Map([...codes.entries()].map(([id, code]) => [code, id]));
    const next: Plan[] = await Promise.all(
      r.data.students.map(async (s) => {
        const viaCode = byCode.get(s.student);
        const match = viaCode && students.find((x) => x.id === viaCode)?.grade === s.grade ? viaCode : students.find((x) => x.grade === s.grade)?.id ?? viaCode ?? "";
        const plan: Plan = { pseudonym: s.student, grade: s.grade, grades: s.grades, studentId: match };
        if (match) plan.diff = diffGrades(await listGrades(familyId, match), s.grades);
        return plan;
      }),
    );
    setPlans(next);
  };

  const setTarget = async (i: number, studentId: string) => {
    if (!plans) return;
    const p = { ...plans[i]!, studentId };
    p.diff = studentId ? diffGrades(await listGrades(familyId, studentId), p.grades) : undefined;
    setPlans(plans.map((x, j) => (j === i ? p : x)));
  };

  const run = async () => {
    if (!plans) return;
    setBusy(true);
    try {
      let total = 0;
      for (const p of plans) if (p.studentId) total += await importGrades(familyId, p.studentId, p.grades);
      setDone(`Uloženo ${total} hodnocení.`);
      setPlans(null);
      setText("");
      onDone();
    } catch (e) {
      setErrors([(e as Error).message]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      eyebrow="Edookit → Studijní koutek"
      title="Stáhnout známky z Edookitu"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Zavřít</button>
          <button className="btn primary" disabled={!plans || busy || plans.every((p) => !p.studentId)} onClick={run}>{busy ? "Ukládám…" : "Importovat známky"}</button>
        </>
      }
    >
      <section className="info-box">
        <p className="info-title">1. Stáhni známky přes Clauda</p>
        <p>Edookit je přístupný jen z tvého počítače, proto známky stahuje Claude v aplikaci Claude na počítači s připojeným Edookitem. Uloží je do souboru ve složce Stažené.</p>
        <div className="name-map">
          {students.map((s) => (
            <label key={s.id} className="field">
              <span>{s.displayName}: jméno v Edookitu</span>
              <input value={names[s.id] ?? ""} onChange={(e) => saveNames({ ...names, [s.id]: e.target.value })} />
            </label>
          ))}
        </div>
        <pre className="cmd">{prompt}</pre>
        <button
          className="btn small"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(prompt);
              setCopied(true);
            } catch {
              setCopied(false);
            }
          }}
        >
          {copied ? "Zkopírováno" : "Zkopírovat pokyn pro Clauda"}
        </button>
      </section>
      <section className="info-box">
        <p className="info-title">2. Nahraj soubor se známkami</p>
        <input
          type="file"
          accept=".json,application/json"
          aria-label="Soubor se známkami"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f) {
              const t = await f.text();
              setText(t);
              await check(t);
            }
          }}
        />
        <textarea className="json" rows={4} placeholder="…nebo sem vlož obsah souboru" value={text} onChange={(e) => setText(e.target.value)} onBlur={() => text.trim() && check(text)} aria-label="Obsah souboru se známkami" />
        {errors.length > 0 && <ul className="error">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
        {done && <p className="ok">{done}</p>}
      </section>
      {plans && (
        <section className="info-box">
          <p className="info-title">3. Kontrola před uložením</p>
          {plans.map((p, i) => (
            <div key={p.pseudonym} className="import-plan">
              <span>{p.pseudonym} · {p.grade}. třída · {p.grades.length} hodnocení</span>
              <select value={p.studentId} onChange={(e) => void setTarget(i, e.target.value)} aria-label={`Komu patří ${p.pseudonym}`}>
                <option value="">neimportovat</option>
                {students.map((s) => <option key={s.id} value={s.id}>{s.displayName} ({s.grade}. třída)</option>)}
              </select>
              {p.diff && <span className="muted small">nové {p.diff.added} · změněné {p.diff.changed} · beze změny {p.diff.same}</span>}
            </div>
          ))}
        </section>
      )}
    </Modal>
  );
}
