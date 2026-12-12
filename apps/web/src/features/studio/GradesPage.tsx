import { useEffect, useMemo, useState } from "react";
import { validateSchoolPackageText, type SchoolPackage } from "@sk/schema";
import type { Student } from "../../data/repo";
import { diffGrades, importGrades, listGrades, setGradeRecommended, setGradeTopic, type Grade } from "../../data/school";
import { setShowGrades, setStudentFocus } from "../../data/studio";
import type { Topic } from "../../data/repo";
import { gradeReason } from "../library/Challenge";
import { subjectMeta } from "../../ui/subjects";
import { Modal } from "../../ui/Modal";
import { GradesView } from "../grades/GradesView";
import { ChildTabs, useStudio } from "./Studio";

/** Stable pseudonyms for the exchange file: students sorted by id → student-a, student-b … */
export function pseudonyms(students: Student[]): Map<string, string> {
  return new Map([...students].sort((a, b) => a.id.localeCompare(b.id)).map((s, i) => [s.id, `student-${String.fromCharCode(97 + i)}`]));
}

export function GradesPage() {
  const { familyId, students, topics, childId, patchStudent } = useStudio();
  const [preview, setPreview] = useState<{ grade: Grade; topic: Topic } | null>(null);
  const [busy, setBusy] = useState(false);
  const [grades, setGrades] = useState<Grade[] | null>(null);
  const [open, setOpen] = useState(false);
  const [reload, setReload] = useState(0);
  const studentId = childId;

  useEffect(() => {
    if (!studentId) return;
    setGrades(null);
    listGrades(familyId, studentId).then(setGrades);
  }, [familyId, studentId, reload]);

  const child = students.find((s) => s.id === studentId);
  const focus = child?.focus;
  const recommendedId = focus?.gradeId;

  const toggleShow = async (on: boolean) => {
    patchStudent(studentId, { showGrades: on });
    await setShowGrades(familyId, studentId, on).catch(() => patchStudent(studentId, { showGrades: !on }));
  };
  const cancel = async () => {
    if (recommendedId) await setGradeRecommended(familyId, studentId, recommendedId, false).catch(() => undefined);
    await setStudentFocus(familyId, studentId, null);
    patchStudent(studentId, { focus: undefined });
    setGrades((list) => (list ?? []).map((x) => (x.id === recommendedId ? { ...x, recommended: undefined } : x)));
  };
  const confirm = async () => {
    if (!preview) return;
    setBusy(true);
    try {
      const { grade, topic } = preview;
      if (recommendedId && recommendedId !== grade.id) await setGradeRecommended(familyId, studentId, recommendedId, false).catch(() => undefined);
      if (grade.topicId !== topic.id) await setGradeTopic(familyId, studentId, grade.id, topic.id);
      await setGradeRecommended(familyId, studentId, grade.id, true);
      const next = { topicId: topic.id, mode: "learn" as const, setAt: new Date().toISOString(), gradeId: grade.id };
      await setStudentFocus(familyId, studentId, next);
      patchStudent(studentId, { focus: next });
      setGrades((list) => (list ?? []).map((x) => (x.id === grade.id ? { ...x, topicId: topic.id, recommended: true } : x.id === recommendedId ? { ...x, recommended: undefined } : x)));
      setPreview(null);
    } finally {
      setBusy(false);
    }
  };

  const lastImport = grades?.reduce<string>((m, g) => (g.importedAt > m ? g.importedAt : m), "");

  return (
    <main className="page wide">
      <div className="row-between">
        <h1>Známky</h1>
        <button className="btn primary" onClick={() => setOpen(true)} disabled={!students.length}>⬇️ Stáhnout známky z Edookitu</button>
      </div>
      <ChildTabs />
      {child && (
        <section className="card stack">
          <label className="check-row">
            <input type="checkbox" checked={child.showGrades === true} onChange={(e) => void toggleShow(e.target.checked)} />
            <span>Zpřístupnit dítěti celý přehled známek</span>
          </label>
          <p className="muted small">
            {child.showGrades ? `${child.displayName} vidí v nabídce „Moje známky“ všechny známky.` : `${child.displayName} známky nevidí.`} Když doporučíš procvičování z konkrétní písemky, dítě u tématu uvidí známku z této písemky.
          </p>
        </section>
      )}
      {lastImport && <p className="muted small">Naposledy staženo {new Date(lastImport).toLocaleString("cs-CZ", { dateStyle: "short", timeStyle: "short" })}. Děti známky jen vidí, stahuje je rodič.</p>}
      {grades === null ? (
        <p className="muted">Načítám…</p>
      ) : (
        <GradesView
          grades={grades}
          topics={(topics ?? []).filter((t) => t.status !== "archived" && t.studentIds.includes(studentId))}
          mode={{
            kind: "parent",
            recommendedId,
            onRecommend: (grade, topic) => setPreview({ grade, topic }),
            onCancel: () => void cancel(),
            onLink: async (g, topicId) => {
              await setGradeTopic(familyId, studentId, g.id, topicId);
              setGrades((list) => (list ?? []).map((x) => (x.id === g.id ? { ...x, topicId: topicId ?? undefined } : x)));
            },
          }}
        />
      )}
      <p className="muted small">🔗 propojeno (dítě vidí tlačítko Procvičit) · 💡 návrh podle předmětu a názvu, potvrď tlačítkem Propojit. Téma musí být schválené, aby ho dítě otevřelo.</p>
      {preview && (
        <Modal
          title="Doporučit k procvičení"
          onClose={() => setPreview(null)}
          footer={
            <>
              <button className="btn" onClick={() => setPreview(null)}>Zpět</button>
              <button className="btn primary" disabled={busy} onClick={() => void confirm()}>Doporučit dítěti k procvičení</button>
            </>
          }
        >
          <p className="muted small">Takhle kartu uvidí {child?.displayName ?? "dítě"} na úvodní stránce jako Dnešní výzvu. Náhled nic nezapíše do výsledků.</p>
          <section className={`recommend card child-preview tone-${subjectMeta(preview.topic.subject).tone}`} aria-label="Náhled karty dítěte">
            <div className="recommend-text">
              <span className="eyebrow">Dnešní výzva · připravil rodič</span>
              <h2><span aria-hidden="true">{subjectMeta(preview.topic.subject).icon} </span>{preview.topic.title}</h2>
              <p>{gradeReason(preview.grade, preview.topic.title)}</p>
            </div>
            <div className="recommend-actions"><span className="btn primary big" aria-disabled="true">▶️ Procvičit 3 otázky</span></div>
          </section>
          <p className="muted small">Známka neříká, které otázky dítěti nejdou, proto výzva vybere otázky z celého tématu.{recommendedId && recommendedId !== preview.grade.id ? " Předchozí doporučení se nahradí." : ""}</p>
        </Modal>
      )}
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
  const codes = useMemo(() => pseudonyms(students), [students]);
  const [copied, setCopied] = useState(false);
  const [text, setText] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");

  // Nicknames are resolved to portal names (and export folders) by children.json of the Edookit MCP server.
  const children = students.map((s) => `{ "student": "${s.displayName}", "pseudonym": "${codes.get(s.id)}", "grade": ${s.grade} }`);
  const prompt = `Stáhni známky z Edookitu pro Studijní koutek. Použij nástroj portal_grades_export s parametrem children: [${children.join(", ")}]. Nic v Edookitu neměň. Na konci mi napiš cesty k vytvořeným souborům a počet známek u každého dítěte.`;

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
        <p>Edookit je přístupný jen z tvého počítače, proto známky stahuje Claude v aplikaci Claude na počítači s připojeným Edookitem. Každé dítě se uloží do vlastní složky podle nastavení Edookit MCP (children.json), jinak do Stažených.</p>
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
        <p className="info-title">2. Nahraj soubor se známkami (u každého dítěte zvlášť)</p>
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
