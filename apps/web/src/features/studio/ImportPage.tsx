import { useState } from "react";
import { Link } from "react-router-dom";
import { validatePackageText, type StudyPackage, type ValidationMessage } from "@sk/schema";
import promptTemplate from "../../../../../prompts/topic-v2.md?raw";
import { PROFILES, effectiveLearning } from "@sk/practice";
import { prepareImport, runImport, setTopicStatus, type ImportItem } from "../../data/studio";
import { dedupeSkills, skillCatalog } from "../skills/catalog";
import { plural } from "../../ui/plural";
import { formatDate } from "./Studio";
import { subjectLabel } from "../library/student";
import { useStudio } from "./Studio";

export function ImportPage() {
  const { familyId, students, topics } = useStudio();
  const [remaps, setRemaps] = useState<{ topic: string; from: string; to: string; title: string }[]>([]);
  const [text, setText] = useState("");
  const [errors, setErrors] = useState<ValidationMessage[]>([]);
  const [warnings, setWarnings] = useState<ValidationMessage[]>([]);
  const [pkg, setPkg] = useState<StudyPackage | null>(null);
  const [items, setItems] = useState<ImportItem[]>([]);
  const [done, setDone] = useState<{ count: number; approved: string[] } | null>(null);
  const [busy, setBusy] = useState(false);

  const check = async (source: string) => {
    setDone(null);
    // Accept the whole Claude answer: take the JSON from a ```json block when present.
    const block = source.match(/```(?:json)?\s*([\s\S]*?)```/);
    const r = validatePackageText((block?.[1] ?? source).trim());
    setWarnings(r.warnings);
    if (!r.ok) {
      setErrors(r.errors);
      setPkg(null);
      setItems([]);
      return;
    }
    setErrors([]);
    setPkg(r.data);
    // Pseudonym student-a → first child with matching grade, else by grade only.
    const byGrade = (grade: number) => students.filter((s) => s.grade === grade).map((s) => s.id);
    // Same skill as one already in the family → keep its id (no duplicates, ADR-026).
    const catalog = skillCatalog(topics ?? []);
    const found: { topic: string; from: string; to: string; title: string }[] = [];
    const deduped = r.data.topics.map((t) => { const d = dedupeSkills(t, catalog.filter((c) => c.topicId !== t.externalKey)); d.remapped.forEach((x) => found.push({ topic: t.title, ...x })); return d.topic; });
    setRemaps(found);
    setItems(await prepareImport(familyId, deduped, (t) => byGrade(t.grade)));
  };

  const confirmImport = async (approve: boolean) => {
    if (!pkg) return;
    setBusy(true);
    try {
      const count = await runImport(familyId, pkg, items);
      const approved: string[] = [];
      if (approve) {
        for (const it of items) {
          if (it.action === "skip" || !it.studentIds.length) continue;
          await setTopicStatus(familyId, it.topic.externalKey, "approved");
          approved.push(`${it.topic.title} (${it.studentIds.map((id) => students.find((s) => s.id === id)?.displayName ?? id).join(", ")})`);
        }
      }
      setDone({ count, approved });
      setText("");
      setPkg(null);
      setItems([]);
    } catch (e) {
      setErrors([{ path: "", message: (e as Error).message }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page">
      <h1>Import učiva</h1>
      <PhotoHowTo />

      <section className="card stack">
        <h2>Vlož odpověď nebo nahraj soubor od Clauda</h2>
        <textarea
          className="json"
          rows={10}
          value={text}
          placeholder="Sem vlož JSON (nebo celou odpověď s blokem ```json)"
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
          aria-label="Balíček JSON"
        />
        <div className="row-tight wrap">
          <button className="btn primary" disabled={!text.trim()} onClick={() => check(text)}>Zkontrolovat</button>
          <label className="btn">
            Načíst soubor
            <input
              type="file"
              accept=".json,application/json,text/plain"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const content = await f.text();
                setText(content);
                await check(content);
              }}
            />
          </label>
        </div>
        {errors.length > 0 && (
          <div className="error stack-tight">
            <strong>Balíček nelze importovat:</strong>
            <ul>{errors.slice(0, 20).map((e, i) => <li key={i}>{e.path ? <code>{e.path}</code> : null} {e.message}</li>)}</ul>
          </div>
        )}
        {done !== null &&
          (done.approved.length ? (
            <p className="ok">Schváleno a zpřístupněno: {done.approved.join("; ")}. Dítě téma uvidí v Moje témata.</p>
          ) : (
            <p className="ok">Importováno {plural(done.count, ["téma", "témata", "témat"])} ke schválení. Schválíš je v sekci <Link to="/ucivo">Učivo</Link>.</p>
          ))}
      </section>

      {pkg && (
        <section className="card stack">
          <h2>Náhled a přiřazení</h2>
          {warnings.length > 0 && (
            <details>
              <summary>{warnings.length} upozornění</summary>
              <ul className="muted">{warnings.map((w, i) => <li key={i}><code>{w.path}</code> {w.message}</li>)}</ul>
            </details>
          )}
          {remaps.length > 0 && (
            <p className="muted small">Sjednocené dovednosti (stejná dovednost už v aplikaci je, použije se její id): {remaps.map((r) => `${r.title}: ${r.from} → ${r.to}`).join("; ")}</p>
          )}
          {items.map((item, i) => (
            <div key={item.topic.externalKey} className="import-item">
              <div className="row-between">
                <div>
                  <strong>{item.topic.title}</strong>
                  <div className="muted small">
                    {subjectLabel(item.topic.subject)} · {item.topic.grade}. třída · {plural(item.topic.notes.length, ["výpisek", "výpisky", "výpisků"])} · {plural(item.topic.flashcards.length, ["kartička", "kartičky", "kartiček"])} · {plural(item.topic.questions.length, ["otázka", "otázky", "otázek"])}
                  </div>
                  <div className="small">{item.topic.examRef?.date ? `📅 Písemka ${formatDate(item.topic.examRef.date)}` : "Bez termínu písemky"}</div>
                </div>
                {item.existing && (
                  <select
                    value={item.action}
                    onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, action: e.target.value as ImportItem["action"] } : x)))}
                    aria-label="Co s existujícím tématem"
                  >
                    <option value="new-version">Nahradit novou verzí (v{item.existing.contentVersion + 1})</option>
                    <option value="skip">Přeskočit</option>
                  </select>
                )}
              </div>
              {item.existing && <p className="muted small">Téma už existuje ({item.existing.status === "approved" ? "schválené" : "koncept"}). Nová verze se vrátí ke schválení.</p>}
              <div className="row-tight wrap">
                {students.map((s) => (
                  <label key={s.id} className="check">
                    <input
                      type="checkbox"
                      checked={item.studentIds.includes(s.id)}
                      onChange={(e) =>
                        setItems(items.map((x, j) => (j === i ? { ...x, studentIds: e.target.checked ? [...x.studentIds, s.id] : x.studentIds.filter((id) => id !== s.id) } : x)))
                      }
                    />
                    {s.displayName}
                  </label>
                ))}
              </div>
            </div>
          ))}
          <p className="muted small">Pro koho: zaškrtnuté dítě téma uvidí hned po schválení.</p>
          <div className="row-tight wrap">
            <button className="btn primary" disabled={busy || items.every((x) => x.action === "skip" || !x.studentIds.length)} onClick={() => confirmImport(true)}>Schválit a zpřístupnit dítěti</button>
            <button className="btn" disabled={busy || items.every((x) => x.action === "skip")} onClick={() => confirmImport(false)}>Importovat jako koncept</button>
          </div>
        </section>
      )}
    </main>
  );
}

/** How to turn photos of a textbook or notebook into a quiz (shown first on the import page). */
function PhotoHowTo() {
  return (
    <section className="card stack howto">
      <h2>📷 Jak vytvořit kvíz z fotky učebnice nebo sešitu</h2>
      <ol className="howto-steps">
        <li>Vyfoť 1–4 stránky z učebnice, pracovního sešitu nebo sešitu. Ostře a celé stránky.</li>
        <li>
          Nahraj fotky do chatu s Claudem a napiš třeba: <q>Připrav z toho kvíz do Studijního koutku pro 4. třídu, písemka 15. 12.</q>
          {" "}V chatu, kde Claude Studijní koutek zná, to stačí. V jiném chatu přidej prompt níže.
        </li>
        <li>Claude připraví výpisky, kartičky a otázky a vrátí soubor JSON. Ten nahraj nebo vlož níže, zkontroluj a importuj. Pak téma v Učivu schval.</li>
      </ol>
      <details className="prompt-details">
        <summary>📋 Zkopírovat prompt pro jiný chat s Claudem</summary>
        <PromptHelper />
      </details>
    </section>
  );
}

/** Profile of the child for the prompt: grade group, parent's override and subject levels (ADR-028). */
function profileText(grade: number, learning?: import("@sk/schema").LearningSettings): string {
  const l = effectiveLearning(grade, learning);
  const levels = Object.entries(learning?.subjects ?? {}).map(([k, v]) => `${k}: ${v === "basic" ? "začátečník" : v === "advanced" ? "pokročilý" : "podle ročníku"}`);
  return `${PROFILES[l.profile].title} (${PROFILES[l.profile].grades})${levels.length ? `, úroveň předmětů: ${levels.join(", ")}` : ""}.`;
}

function PromptHelper() {
  const { students, topics } = useStudio();
  const [grade, setGrade] = useState(String(students[0]?.grade ?? 4));
  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("");
  const [date, setDate] = useState("");
  const [copied, setCopied] = useState(false);
  const pseudonym = `student-${String.fromCharCode(97 + Math.max(0, students.findIndex((s) => String(s.grade) === grade)))}`;
  const filled = promptTemplate
    .replaceAll("{{ROCNIK}}", grade)
    .replaceAll("{{PREDMET}}", subject || "(doplň)")
    .replaceAll("{{TEMA}}", topic || "(doplň)")
    .replaceAll("{{TERMIN}}", date || "není")
    .replaceAll("{{PSEUDONYM}}", pseudonym)
    .replaceAll("{{PROFIL}}", profileText(Number(grade), students.find((s) => String(s.grade) === grade)?.learning)) + knownSkills(topics ?? []);

  return (
    <div className="stack">
      <p className="muted">Vyplň, zkopíruj a vlož do chatu spolu s fotkami. Prompt obsahuje celý formát souboru. Jméno dítěte se do Claude neposílá, jen ročník.</p>
      <div className="row-wrap">
        <label className="field"><span>Ročník</span>
          <select value={grade} onChange={(e) => setGrade(e.target.value)}>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((g) => <option key={g} value={g}>{g}.</option>)}
          </select>
        </label>
        <label className="field"><span>Předmět</span><input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="např. přírodověda" /></label>
        <label className="field"><span>Téma</span><input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="např. Les" /></label>
        <label className="field"><span>Písemka</span><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      </div>
      <button
        className="btn"
        onClick={async () => {
          await navigator.clipboard.writeText(filled);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? "Zkopírováno ✓" : "Zkopírovat prompt"}
      </button>
    </div>
  );
}

/** Existing skill ids appended to the prompt, so new packages re-use them (ADR-026). */
function knownSkills(topics: Parameters<typeof skillCatalog>[0]): string {
  const cat = skillCatalog(topics);
  if (!cat.length) return "";
  return "\n\nUž existující dovednosti v rodině – pokud jde o stejnou dovednost, použij přesně toto id:\n" + cat.map((c) => `- ${c.id} – ${c.title} (${c.subject})`).join("\n") + "\n";
}
