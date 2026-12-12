// Doplnit dovednosti k existujícímu učivu (ADR-026): automatic proposal, export for Claude,
// update import, preview, save without losing history, retro-computation from attempts.
import { useState } from "react";
import { Link } from "react-router-dom";
import { validatePackageText, validatePackage, type PackageTopic } from "@sk/schema";
import type { Topic } from "../../data/repo";
import { download, replaceTopicContent, topicToPackageTopic } from "../../data/studio";
import { backfillPrompt, dedupeSkills, exportPackage, proposeSkills, sameQuestions, skillCatalog } from "../skills/catalog";
import { backfillTopic } from "../skills/backfill";
import { subjectMeta } from "../../ui/subjects";
import { useStudio } from "./Studio";

interface Preview { topic: Topic; next: PackageTopic; source: "auto" | "claude"; reason?: string; remapped: string[] }

export function SkillsBackfill() {
  const { familyId, topics, students } = useStudio();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [msg, setMsg] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const list = (topics ?? []).filter((t) => t.status !== "archived").sort((a, b) => Number((a.skills?.length ?? 0) > 0) - Number((b.skills?.length ?? 0) > 0) || a.title.localeCompare(b.title));
  const catalog = skillCatalog(topics ?? []);
  const name = (id: string) => students.find((s) => s.id === id)?.displayName ?? id;

  const auto = (t: Topic) => {
    const p = proposeSkills(t);
    if (!p) return setMsg({ ...msg, [t.id]: "U tohoto tématu nejde dovednosti spolehlivě odhadnout. Použij export pro Clauda." });
    const pt = topicToPackageTopic(t);
    pt.skills = p.skills;
    pt.questions = pt.questions.map((q) => (p.assign[q.id] ? { ...q, skillId: p.assign[q.id] } : q));
    const d = dedupeSkills(pt, catalog.filter((c) => c.topicId !== t.id));
    setPreview({ topic: t, next: d.topic, source: "auto", reason: p.reason, remapped: d.remapped.map((r) => `${r.title}: ${r.from} → ${r.to}`) });
  };
  const upload = async (t: Topic, file: File) => {
    setError("");
    const r = validatePackageText(await file.text());
    if (!r.ok) return setError(r.errors.slice(0, 5).map((e) => `${e.path} ${e.message}`).join("; "));
    const pt = r.data.topics.find((x) => x.externalKey === t.id) ?? r.data.topics[0]!;
    if (!sameQuestions(t.questions, pt.questions)) return setError("Soubor mění otázky (id nebo zadání). Takový soubor importuj jako novou verzi v Importu; tady jde jen o doplnění dovedností.");
    const d = dedupeSkills(pt, catalog.filter((c) => c.topicId !== t.id));
    setPreview({ topic: t, next: d.topic, source: "claude", remapped: d.remapped.map((x) => `${x.title}: ${x.from} → ${x.to}`) });
  };
  const save = async () => {
    if (!preview) return;
    setBusy(true);
    try {
      const v = validatePackage({ schema: "rsp.package", schemaVersion: 1, topics: [preview.next] });
      if (!v.ok) { setError(v.errors.slice(0, 5).map((e) => e.message).join("; ")); return; }
      // Keeps question ids/revisions, approval, children and exam date; only learning metadata changes.
      await replaceTopicContent(familyId, preview.topic, v.data.topics[0]!);
      const withSkills = { ...preview.topic, skills: v.data.topics[0]!.skills, questions: preview.topic.questions.map((q) => ({ ...q, skillId: v.data.topics[0]!.questions.find((x) => x.id === q.id)?.skillId })) } as Topic;
      const res = await backfillTopic(familyId, withSkills);
      const text = res.length ? res.map((r) => `${name(r.studentId)}: ${r.answers ? `${r.skills} ${r.skills === 1 ? "dovednost" : r.skills < 5 ? "dovednosti" : "dovedností"} z ${r.answers} dřívějších odpovědí` : "bez dřívějších odpovědí po otázkách"}`).join(", ") : "téma nemá přiřazené dítě";
      setMsg({ ...msg, [preview.topic.id]: `Uloženo ✓ Dopočítáno z historie: ${text}.` });
      setPreview(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page">
      <h1>Doplnit dovednosti k existujícímu učivu</h1>
      <p className="muted">Dovednosti naplní Mapu znalostí. U matematiky a angličtiny je umím navrhnout automaticky, u ostatních témat připrav doplnění s Claudem: stáhni soubor, pošli ho Claudovi s promptem a výsledek nahraj zpět. Historie výsledků, id otázek, schválení, přiřazení dětem a termíny písemek zůstanou.</p>
      <details className="prompt-details">
        <summary>📋 Prompt pro Clauda</summary>
        <pre className="prompt-pre">{backfillPrompt(catalog)}</pre>
        <button className="btn small" onClick={() => { void navigator.clipboard.writeText(backfillPrompt(catalog)); setCopied(true); }}>{copied ? "Zkopírováno ✓" : "Zkopírovat prompt"}</button>
      </details>
      {error && <p className="error">{error}</p>}
      <div className="stack">
        {list.map((t) => {
          const m = subjectMeta(t.subject);
          const assigned = t.questions.filter((q) => q.skillId).length;
          return (
            <section key={t.id} className="card stack">
              <div className="row-between wrap">
                <div><b>{m.icon} {t.title}</b><br /><span className="muted small">{m.label} · {t.questions.length} otázek · {t.skills?.length ? `${t.skills.length} dovedností, přiřazeno ${assigned}/${t.questions.length}` : "bez dovedností"} · {t.studentIds.map(name).join(", ") || "bez dítěte"}</span></div>
                <div className="row-tight wrap">
                  <button className="btn small" onClick={() => auto(t)}>Navrhnout automaticky</button>
                  <button className="btn small" onClick={() => download(`${t.id}-dovednosti.json`, exportPackage(topicToPackageTopic(t)))}>Export pro Clauda</button>
                  <label className="btn small">Nahrát doplněný JSON<input type="file" accept=".json,application/json,text/plain" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(t, f); e.target.value = ""; }} /></label>
                </div>
              </div>
              {msg[t.id] && <p className="muted small">{msg[t.id]}</p>}
              {preview?.topic.id === t.id && (
                <div className="backfill-preview stack">
                  <h3>Náhled {preview.source === "auto" ? "automatického návrhu" : "doplnění od Clauda"}</h3>
                  {preview.reason && <p className="muted small">{preview.reason}</p>}
                  {preview.remapped.length > 0 && <p className="muted small">Sjednoceno s existujícími dovednostmi: {preview.remapped.join("; ")}</p>}
                  {preview.next.skills.map((k) => {
                    const qs = preview.next.questions.filter((q) => q.skillId === k.id);
                    return (
                      <details key={k.id} open={qs.length <= 6}>
                        <summary><b>{k.title}</b> <span className="muted small">{k.id} · {qs.length} otázek{k.prerequisites.length ? ` · navazuje na ${k.prerequisites.join(", ")}` : ""}</span></summary>
                        <ul className="plain small">{qs.map((q) => <li key={q.id}>{q.prompt}</li>)}</ul>
                      </details>
                    );
                  })}
                  {preview.next.questions.some((q) => !q.skillId) && <p className="muted small">Bez dovednosti: {preview.next.questions.filter((q) => !q.skillId).map((q) => q.prompt).slice(0, 6).join(" · ")}</p>}
                  <div className="row-tight"><button className="btn primary" disabled={busy} onClick={() => void save()}>Uložit a dopočítat z historie</button><button className="btn" onClick={() => setPreview(null)}>Zrušit</button></div>
                </div>
              )}
            </section>
          );
        })}
        {list.length === 0 && <p className="empty-box">Zatím tu není žádné učivo. <Link to="/import">Importovat učivo</Link></p>}
      </div>
    </main>
  );
}
