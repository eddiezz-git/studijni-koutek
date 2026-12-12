import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { validatePackage, type Question } from "@sk/schema";
import type { Topic } from "../../data/repo";
import { deleteTopic, replaceTopicContent, setTopicStatus, topicToPackageTopic, updateTopicMeta } from "../../data/studio";
import { expectedText } from "../quiz/engine";
import { subjectLabel } from "../library/student";
import { STATUS_LABEL, useStudio } from "./Studio";

const TYPE_LABEL: Record<Question["type"], string> = {
  "single-choice": "výběr jedné",
  "multi-choice": "výběr více",
  "true-false": "pravda/nepravda",
  "text-knowledge": "text",
  "text-spelling": "pravopis",
  numeric: "číslo",
  quantity: "veličina",
  open: "otevřená",
};

export function TopicDetail() {
  const { topicId = "" } = useParams();
  const { topics, familyId } = useStudio();
  const topic = topics?.find((t) => t.id === topicId);
  const [editing, setEditing] = useState(false);

  if (!topics) return <main className="page muted">Načítám…</main>;
  if (!topic) return <main className="page"><p>Téma neexistuje.</p><Link to="/ucivo">← Učivo</Link></main>;

  return (
    <main className="page">
      <Link to="/ucivo" className="muted">← Učivo</Link>
      <header className="row-between">
        <div>
          <div className="subject">{subjectLabel(topic.subject)} · {topic.grade}. třída · verze {topic.contentVersion}</div>
          <h1>{topic.title}</h1>
        </div>
        <span className={`status ${topic.status}`}>{STATUS_LABEL[topic.status]}</span>
      </header>
      <MetaEditor topic={topic} familyId={familyId} />
      {editing ? <JsonEditor topic={topic} familyId={familyId} onDone={() => setEditing(false)} /> : <Preview topic={topic} familyId={familyId} onEdit={() => setEditing(true)} />}
    </main>
  );
}

function MetaEditor({ topic, familyId }: { topic: Topic; familyId: string }) {
  const { students } = useStudio();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card stack">
      <div className="row-wrap">
        <div className="stack-tight">
          <strong>Pro koho</strong>
          {students.map((s) => (
            <label key={s.id} className="check">
              <input
                type="checkbox"
                checked={topic.studentIds.includes(s.id)}
                disabled={busy}
                onChange={(e) =>
                  run(() =>
                    updateTopicMeta(familyId, topic.id, {
                      studentIds: e.target.checked ? [...topic.studentIds, s.id] : topic.studentIds.filter((x) => x !== s.id),
                    }),
                  )
                }
              />
              {s.displayName}
            </label>
          ))}
        </div>
        <label className="field">
          <span>Termín písemky</span>
          <input
            type="date"
            value={topic.examRef?.date ?? ""}
            disabled={busy}
            onChange={(e) =>
              run(() => updateTopicMeta(familyId, topic.id, { examRef: { ...(e.target.value ? { date: e.target.value } : {}), edookitId: topic.examRef?.edookitId ?? null } }))
            }
          />
        </label>
      </div>
      {error && <p className="error">{error}</p>}
      <div className="row-tight wrap">
        {topic.status !== "approved" && (
          <button className="btn primary" disabled={busy || topic.studentIds.length === 0} onClick={() => run(() => setTopicStatus(familyId, topic.id, "approved"))}>
            Schválit a zpřístupnit
          </button>
        )}
        {topic.status === "approved" && <button className="btn" disabled={busy} onClick={() => run(() => setTopicStatus(familyId, topic.id, "draft"))}>Skrýt (zpět ke schválení)</button>}
        {topic.status !== "archived" && <button className="btn" disabled={busy} onClick={() => run(() => setTopicStatus(familyId, topic.id, "archived"))}>Archivovat</button>}
        <button
          className="btn danger"
          disabled={busy}
          onClick={() => {
            if (confirm(`Smazat téma „${topic.title}“? Výsledky dětí zůstanou, ale téma už nepůjde procvičovat. Akci nelze vrátit.`)) {
              void run(async () => {
                await deleteTopic(familyId, topic.id);
                navigate("/ucivo");
              });
            }
          }}
        >
          Smazat
        </button>
      </div>
      {topic.studentIds.length === 0 && topic.status !== "approved" && <p className="muted">Před schválením vyber alespoň jedno dítě.</p>}
    </section>
  );
}

function Preview({ topic, familyId, onEdit }: { topic: Topic; familyId: string; onEdit: () => void }) {
  const [editQ, setEditQ] = useState<string | null>(null);
  return (
    <>
      <section className="stack">
        <div className="row-between">
          <h2>Výpisky ({topic.notes.length})</h2>
          <button className="btn small" onClick={onEdit}>Upravit obsah (JSON)</button>
        </div>
        <ul className="notes">
          {topic.notes.map((n) => (
            <li key={n.id}>
              <span>{n.text}</span>
              {n.extension && <span className="tag">mimo podklady</span>}
            </li>
          ))}
        </ul>
      </section>
      <section className="stack">
        <h2>Kartičky ({topic.flashcards.length})</h2>
        <div className="table-wrap">
          <table className="data">
            <tbody>
              {topic.flashcards.map((c) => (
                <tr key={c.id}><td>{c.front}</td><td>{c.back}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="stack">
        <h2>Otázky ({topic.questions.length})</h2>
        <ol className="question-list">
          {topic.questions.map((q) => (
            <li key={q.id}>
              {editQ === q.id ? (
                <QuestionEditor topic={topic} familyId={familyId} question={q} onDone={() => setEditQ(null)} />
              ) : (
              <>
              <div className="row-between">
                <strong>{q.prompt}</strong>
                <span className="row-tight">
                  <span className="muted small">{TYPE_LABEL[q.type]} · rev {q.rev}</span>
                  <button className="btn small" onClick={() => setEditQ(q.id)}>✏️ Upravit otázku</button>
                </span>
              </div>
              {(q.type === "single-choice" || q.type === "multi-choice") && (
                <ul className="plain">
                  {q.options.map((o) => (
                    <li key={o.id} className={q.answer.correct.includes(o.id) ? "good" : ""}>{q.answer.correct.includes(o.id) ? "✓ " : "· "}{o.text}</li>
                  ))}
                </ul>
              )}
              {q.type !== "single-choice" && q.type !== "multi-choice" && <p>{q.type === "open" ? "Vzor" : "Správně"}: <b>{expectedText(q) || "hodnotí rodič"}</b>{"accepted" in q.answer && q.answer.accepted.length > 1 ? ` (i: ${q.answer.accepted.slice(1).join(", ")})` : ""}</p>}
              {q.explanation && <p className="muted">{q.explanation}</p>}
              </>
              )}
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

function JsonEditor({ topic, familyId, onDone }: { topic: Topic; familyId: string; onDone: () => void }) {
  const [text, setText] = useState(() => JSON.stringify(topicToPackageTopic(topic), null, 2));
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      return setErrors([`Neplatný JSON: ${(e as Error).message}`]);
    }
    const r = validatePackage({ schema: "rsp.package", schemaVersion: 1, topics: [parsed] });
    if (!r.ok) return setErrors(r.errors.map((e) => `${e.path.replace(/^topics\[0\]\.?/, "")}: ${e.message}`));
    const next = r.data.topics[0]!;
    if (next.externalKey !== topic.externalKey) return setErrors(["externalKey nelze měnit."]);
    setBusy(true);
    try {
      await replaceTopicContent(familyId, topic, next);
      onDone();
    } catch (e) {
      setErrors([(e as Error).message]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="stack">
      <h2>Úprava obsahu</h2>
      <p className="muted">Změněné otázky dostanou novou revizi, historie výsledků zůstane zachována. Formát odpovídá balíčku z Claude.</p>
      <textarea className="json" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} rows={24} aria-label="Obsah tématu v JSON" />
      {errors.length > 0 && <ul className="error">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
      <div className="row-tight">
        <button className="btn primary" onClick={save} disabled={busy}>Uložit</button>
        <button className="btn" onClick={onDone} disabled={busy}>Zrušit</button>
      </div>
    </section>
  );
}

/**
 * Fix typos in one question: prompt, option texts, hint and explanation.
 * Type and correct answers stay; the change bumps the question revision.
 */
function QuestionEditor({ topic, familyId, question, onDone }: { topic: Topic; familyId: string; question: Question; onDone: () => void }) {
  const [prompt, setPrompt] = useState(question.prompt);
  const [hint, setHint] = useState(question.hint ?? "");
  const [explanation, setExplanation] = useState(question.explanation ?? "");
  const [options, setOptions] = useState<Record<string, string>>(() =>
    question.type === "single-choice" || question.type === "multi-choice" ? Object.fromEntries(question.options.map((o) => [o.id, o.text])) : {},
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const edited = {
      ...question,
      prompt: prompt.trim(),
      ...(question.type === "single-choice" || question.type === "multi-choice"
        ? { options: question.options.map((o) => ({ ...o, text: (options[o.id] ?? o.text).trim() })) }
        : {}),
    } as Question;
    // Firestore rejects undefined values: drop empty optional texts entirely.
    if (hint.trim()) edited.hint = hint.trim();
    else delete edited.hint;
    if (explanation.trim()) edited.explanation = explanation.trim();
    else delete edited.explanation;
    const pkgTopic = topicToPackageTopic(topic);
    pkgTopic.questions = pkgTopic.questions.map((x) => (x.id === question.id ? edited : x));
    const r = validatePackage({ schema: "rsp.package", schemaVersion: 1, topics: [pkgTopic] });
    if (!r.ok) return setError(r.errors.map((e) => e.message).join(" "));
    setBusy(true);
    try {
      await replaceTopicContent(familyId, topic, r.data.topics[0]!);
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const correct = question.type === "single-choice" || question.type === "multi-choice" ? question.answer.correct : [];
  return (
    <div className="question-editor stack">
      <label className="field"><span>Zadání</span><textarea rows={2} value={prompt} onChange={(e) => setPrompt(e.target.value)} /></label>
      {Object.keys(options).length > 0 && (
        <div className="stack-tight">
          <span>Možnosti (správnost se nemění)</span>
          {Object.entries(options).map(([id, text]) => (
            <label key={id} className="option-edit">
              <span className={correct.includes(id) ? "good" : "muted"}>{correct.includes(id) ? "✓" : "·"}</span>
              <input value={text} onChange={(e) => setOptions({ ...options, [id]: e.target.value })} aria-label={`Možnost ${id}`} />
            </label>
          ))}
        </div>
      )}
      {question.type !== "single-choice" && question.type !== "multi-choice" && <p className="muted small">Správná odpověď: {expectedText(question) || "hodnotí rodič"} (mění se v úpravě JSON)</p>}
      <label className="field"><span>Nápověda</span><input value={hint} onChange={(e) => setHint(e.target.value)} /></label>
      <label className="field"><span>Vysvětlení</span><textarea rows={2} value={explanation} onChange={(e) => setExplanation(e.target.value)} /></label>
      {error && <p className="error">{error}</p>}
      <div className="row-tight">
        <button className="btn primary small" disabled={busy || !prompt.trim()} onClick={save}>Uložit otázku</button>
        <button className="btn small" disabled={busy} onClick={onDone}>Zrušit</button>
      </div>
    </div>
  );
}
