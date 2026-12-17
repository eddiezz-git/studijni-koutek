import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { GradeResult, Response } from "@sk/grading";
import type { AttemptAnswer, AttemptMode, ProgressDoc, Question } from "@sk/schema";
import { getProgress, saveAttempt, saveProgress, type Topic } from "../../data/repo";
import { deviceId } from "../../device";
import { speak, stopSpeaking, useVoice } from "../../speech";
import { Modal } from "../../ui/Modal";
import { claimDaily } from "../../data/rewards";
import { updateSkills, type SkillChange } from "../../data/skills";
import { LEVELS } from "@sk/practice";
import { TEXT, answerLine, resultLine, type Skin } from "../../ui/skin";
import { guideLine } from "../../ui/guide";
import { QUESTIONS, plural, outOf } from "../../ui/plural";
import { SpeakButton } from "../../ui/SpeakButton";
import { useStudent } from "../library/student";
import { clearDraft, loadDraft, saveDraft, type QuizDraft } from "./draft";
import { REASON_TEXT, applyAttempt, buildQuiz, gradeItem, hintSteps, itemsFor, summarize, type QuizItem } from "./engine";
import { adaptAfterAnswer, reorderRemaining, type AnswerInfo, type PlanQuestion } from "@sk/practice";

const APP_VERSION = "0.1.0";

export function QuizPage() {
  const { topicId = "", mode: modeParam = "learn" } = useParams();
  const { topics, familyId, studentId, profile, young, skin } = useStudent();
  const topic = topics?.find((t) => t.id === topicId);
  const [params] = useSearchParams();
  const challenge = params.get("vyzva") === "1";
  const count = Number(params.get("n")) || 0;
  // Planned challenge: exact question ids chosen by composeChallenge (ADR-020).
  const planIds = params.get("plan")?.split(",").filter(Boolean) ?? [];
  const [setup, setSetup] = useState<{ draft: QuizDraft; items: QuizItem[]; progress: ProgressDoc | null } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!topic) return;
    let cancelled = false;
    (async () => {
      const progress = await getProgress(familyId, studentId, topic.id);
      const byId = new Map(topic.questions.map((q) => [q.id, q]));
      if (modeParam === "pokracovat") {
        const draft = await loadDraft(studentId, topic.id);
        if (draft && draft.contentVersion === topic.contentVersion && draft.itemIds.every((id) => byId.has(id))) {
          const items = draft.itemIds.map((id) => ({ question: byId.get(id)!, optionOrder: draft.optionOrders[id] }));
          if (!cancelled) setSetup({ draft, items, progress });
          return;
        }
        await clearDraft(studentId, topic.id); // content changed meanwhile: start again
      }
      const mode: AttemptMode = modeParam === "test" || modeParam === "mistakes" ? modeParam : "learn";
      const base = profile?.quiz ?? (young ? { min: 5, max: 8 } : { min: 10, max: 15 });
      const limits = count > 0 ? { min: count, max: count } : base;
      const plan = planIds.length && mode === "learn" ? { mode, items: itemsFor(topic.questions, planIds) } : buildQuiz(topic.questions, progress, mode, limits);
      if (!plan.items.length) return setError("Není co procvičovat.");
      const draft: QuizDraft = {
        id: crypto.randomUUID(),
        topicId: topic.id,
        contentVersion: topic.contentVersion,
        mode,
        itemIds: plan.items.map((i) => i.question.id),
        optionOrders: Object.fromEntries(plan.items.filter((i) => i.optionOrder).map((i) => [i.question.id, i.optionOrder!])),
        answers: [],
        startedAt: new Date().toISOString(),
        hintsUsed: 0,
        ...(challenge ? { challenge: true } : {}),
      };
      if (!cancelled) setSetup({ draft, items: plan.items, progress });
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topic?.id, modeParam]);

  if (!topics) return <main className="page muted">Načítám…</main>;
  if (!topic) return <main className="page"><p>Téma nebylo nalezeno.</p><Link to="/">← Zpět</Link></main>;
  if (error) return <main className="page"><p>{error}</p><Link to={`/tema/${topic.id}`}>← Zpět</Link></main>;
  if (!setup) return <main className="page muted">Připravuji otázky…</main>;
  return <QuizRunner key={setup.draft.id + modeParam} topic={topic} {...setup} familyId={familyId} studentId={studentId} young={young} skin={skin} rewardMode={profile?.rewardMode ?? (young ? "per-correct" : "percent")} />;
}

interface RunnerProps {
  topic: Topic;
  draft: QuizDraft;
  items: QuizItem[];
  progress: ProgressDoc | null;
  familyId: string;
  studentId: string;
  young: boolean;
  skin: Skin;
  rewardMode: "percent" | "per-correct";
}

function QuizRunner({ topic, draft: initialDraft, items: initialItems, progress, familyId, studentId, young, skin, rewardMode }: RunnerProps) {
  const navigate = useNavigate();
  const voice = useVoice(topic.lang);
  const [draft, setDraft] = useState(initialDraft);
  const [feedback, setFeedback] = useState<{ result: GradeResult; answer: AttemptAnswer; response: Response; mistake?: string; mistakeSkill?: string } | null>(null);
  // Adaptive practice (ADR-020): the list can grow by a similar example, basics or a retry.
  const [items, setItems] = useState(initialItems);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const { profile: me } = useStudent();
  const guide = me?.guide && me.guide !== "none" ? me.guide : null;
  const adapt = useRef({ inserted: 0, retried: new Set<string>(), basicsDone: new Set<string>(), mistakeSkill: undefined as string | undefined });
  const [leaving, setLeaving] = useState(false);
  // Hint step shown: 0 none, 1–3 hints, 4 full solution (ADR-019).
  const [hintLevel, setHintLevel] = useState(0);
  const [finished, setFinished] = useState(false);
  const [star, setStar] = useState<"none" | "pending" | "won" | "had">("none");
  const [grown, setGrown] = useState<SkillChange[]>([]);
  const index = draft.answers.length;
  const item = items[index];
  const learn = draft.mode !== "test";

  useEffect(() => {
    if (young && item && voice && !feedback) speak(item.question.speech ?? item.question.prompt, voice);
    return () => stopSpeaking();
  }, [index, voice]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (response: Response) => {
    if (!item || feedback) return;
    const graded = gradeItem(item, response, hintLevel);
    adapt.current.mistakeSkill = graded.mistakeSkill;
    if (learn || graded.result.outcome === "review") setFeedback({ ...graded, response });
    else commit(graded.answer);
  };

  const info = (a: AttemptAnswer): AnswerInfo => ({ questionId: a.questionId, ...(a.skillId ? { skillId: a.skillId } : {}), correct: a.outcome === "correct", hintLevel: a.hintLevel ?? 0 });

  /** New item list after an answer: insert a similar example / basics / retry, or adjust difficulty. */
  const adaptItems = (answer: AttemptAnswer): { list: QuizItem[]; orders: Record<string, string[]> } => {
    const at = draft.answers.length; // position of the answered item
    if (draft.mode === "test" || answer.outcome === "review") return { list: items, orders: {} };
    const plan = topic.questions as unknown as PlanQuestion[];
    const ins = adaptAfterAnswer(
      { ...info(answer), ...(adapt.current.mistakeSkill ? { mistakeSkill: adapt.current.mistakeSkill } : {}) },
      {
        questions: plan,
        used: new Set(items.map((i) => i.question.id)),
        history: draft.answers.map(info),
        inserted: adapt.current.inserted,
        prerequisites: (id) => topic.skills?.find((k) => k.id === id)?.prerequisites ?? [],
        retried: adapt.current.retried,
        basicsDone: adapt.current.basicsDone,
      },
    );
    if (ins) {
      const add = itemsFor(topic.questions, ins.ids);
      const pos = ins.at === "next" ? at + 1 : Math.min(at + 1 + ins.at, items.length);
      const list = [...items.slice(0, pos), ...add, ...items.slice(pos)];
      adapt.current.inserted += ins.kind === "retry" ? 1 : add.length;
      if (ins.kind === "retry") adapt.current.retried.add(answer.questionId);
      if (ins.kind === "basics" && answer.skillId) adapt.current.basicsDone.add(answer.skillId);
      setNotes((n) => ({ ...n, [pos]: ins.message }));
      return { list, orders: Object.fromEntries(add.filter((i) => i.optionOrder).map((i) => [i.question.id, i.optionOrder!])) };
    }
    const head = items.slice(0, at + 1);
    const rest = reorderRemaining(items.slice(at + 1).map((i) => i.question as unknown as PlanQuestion), answer.skillId, [...draft.answers, answer].map(info));
    const byId = new Map(items.slice(at + 1).map((i) => [i.question.id, i]));
    return { list: [...head, ...rest.map((q) => byId.get(q.id)!)], orders: {} };
  };

  const commit = (answer: AttemptAnswer) => {
    const { list, orders } = adaptItems(answer);
    adapt.current.mistakeSkill = undefined;
    if (list !== items) setItems(list);
    const next = { ...draft, itemIds: list.map((i) => i.question.id), optionOrders: { ...draft.optionOrders, ...orders }, answers: [...draft.answers, answer], hintsUsed: draft.hintsUsed + (hintLevel > 0 ? 1 : 0) };
    setDraft(next);
    setFeedback(null);
    setHintLevel(0);
    if (next.answers.length === list.length) finish(next);
    else void saveDraft(studentId, next);
  };

  const finish = (d: QuizDraft) => {
    const finishedAt = new Date();
    const summary = summarize(d.answers, rewardMode);
    // Not awaited: offline the write waits in the Firestore queue (ADR-004).
    saveAttempt(familyId, {
      id: d.id,
      studentId,
      topicId: d.topicId,
      contentVersion: d.contentVersion,
      mode: d.mode,
      startedAt: new Date(d.startedAt),
      finishedAt,
      answers: d.answers,
      score: { correct: summary.correct, total: summary.total },
      stars: summary.stars,
      durationMs: finishedAt.getTime() - Date.parse(d.startedAt),
      hintsUsed: d.hintsUsed,
      deviceId: deviceId(),
      appVersion: APP_VERSION,
    }).catch((e: { code?: string }) => {
      // Re-sent attempt that already exists: the rules deny the update; treat as saved.
      if (e?.code !== "permission-denied") console.warn("Uložení pokusu selhalo", e);
    });
    void saveProgress(familyId, studentId, d.topicId, applyAttempt(progress, studentId, d.answers, summary.percent, finishedAt)).catch(() => undefined);
    void clearDraft(studentId, d.topicId);
    void updateSkills(familyId, studentId, topic, d.answers, d.id, finishedAt).then(setGrown, () => undefined);
    if (d.challenge) {
      // Create-only document per day: a repeat (refresh, second device) is refused, so one star a day.
      setStar("pending");
      void claimDaily(familyId, studentId, d.topicId, d.id).then((won) => setStar(won ? "won" : "had"));
    }
    setFinished(true);
  };

  const practiceTab = `/tema/${topic.id}?tab=practice`;
  const leave = (to = practiceTab) => {
    // An answered question waiting for "Další" is saved too, unless it was the last one.
    // A self-check not yet decided is left out (the question will come again).
    if (feedback && feedback.result.outcome !== "review" && index + 1 < items.length) commit(feedback.answer);
    navigate(to);
  };
  const answered = index + (feedback ? 1 : 0);

  if (finished) return <Results topic={topic} answers={draft.answers} rewardMode={rewardMode} young={young} test={!learn} star={star} skin={skin} grown={grown} guide={guide} />;
  if (!item) return null;

  const q = item.question;
  return (
    <main className="page quiz">
      <header className="topbar">
        <button className="btn small exit-btn" onClick={() => (answered === 0 ? navigate(practiceTab) : setLeaving(true))} aria-label="Přerušit">✕</button>
        <div className="progress-bar" aria-label={`Otázka ${index + 1} z ${items.length}`}>
          <span style={{ width: `${(index / items.length) * 100}%` }} />
        </div>
        <span className="muted">{index + 1}/{items.length}</span>
        <button className="btn small exit-btn" onClick={() => (answered === 0 ? navigate("/") : setLeaving(true))} aria-label="Domů">🏠</button>
      </header>

      {notes[index] && !feedback && <p className="adapt-note" role="status">{notes[index]}</p>}
      <section className="question">
        <p className="prompt">{q.prompt}</p>
        {/* In a foreign-language topic only questions with "speech" are read aloud (a Czech prompt must not be read in the foreign voice). */}
        {(q.speech || topic.lang === "cs") && <SpeakButton text={q.speech ?? q.prompt} lang={topic.lang} large={young} />}
      </section>

      {learn && !feedback && <SteppedHints q={q} level={hintLevel} onLevel={setHintLevel} young={young} />}

      <AnswerInput key={q.id} item={item} disabled={Boolean(feedback)} onSubmit={submit} young={young} lang={topic.lang} reveal={feedback ? { response: feedback.response, outcome: feedback.result.outcome } : null} />

      {feedback && feedback.result.outcome === "review" && (
        <section className="feedback review" role="status">
          <strong>Zkontroluj se sám{young ? "a" : "/a"}</strong>
          <p>Tvoje odpověď: <b>{String(feedback.answer.response || "—")}</b></p>
          <p>Vzorová odpověď: <b>{feedback.answer.expected}</b></p>
          {q.explanation && <p className="explanation">💡 {q.explanation}</p>}
          <p className="muted">Mám to správně?</p>
          <div className="row centered">
            <button className="btn primary big" onClick={() => commit({ ...feedback.answer, outcome: "correct", selfGraded: true })}>✓ Mám to správně</button>
            <button className="btn big" onClick={() => commit({ ...feedback.answer, outcome: "incorrect", selfGraded: true })}>Ještě to neumím</button>
          </div>
        </section>
      )}
      {feedback && feedback.result.outcome !== "review" && (
        <section className={`feedback ${feedback.result.outcome}`} role="status">
          <strong>
            {answerLine(skin, feedback.result.outcome === "correct", young)}
          </strong>
          {feedback.result.outcome === "incorrect" && (
            <>
              {feedback.result.reason && REASON_TEXT[feedback.result.reason] && <p>{REASON_TEXT[feedback.result.reason]}</p>}
              {feedback.mistake && <p className="mistake-tip">🔎 {feedback.mistake}</p>}
              {guide && feedback.result.outcome === "incorrect" && <p className="guide-line"><span aria-hidden="true">{guide}</span> {guideLine({ kind: "wrong" }, index)}</p>}
              <p>Správně je: <b>{feedback.answer.expected}</b></p>
            </>
          )}
          {guide && feedback.result.outcome === "correct" && draft.answers.some((a) => a.questionId === feedback.answer.questionId && a.outcome === "incorrect") && <p className="guide-line"><span aria-hidden="true">{guide}</span> {guideLine({ kind: "corrected" }, index)}</p>}
          {q.explanation && <p className="explanation">💡 {q.explanation}</p>}
          <button className="btn primary big" autoFocus onClick={() => commit(feedback.answer)}>
            {index + 1 === items.length ? "Dokončit" : "Další"}
          </button>
        </section>
      )}
      {leaving && (
        <Modal
          title="Přerušit kvíz?"
          onClose={() => setLeaving(false)}
          footer={
            <>
              <button className="btn" onClick={() => leave("/")}>🏠 Domů</button>
              <button className="btn" onClick={() => leave()}>Ukončit</button>
              <button className="btn primary" autoFocus onClick={() => setLeaving(false)}>Pokračovat v kvízu</button>
            </>
          }
        >
          <p>
            {index + 1 >= items.length && feedback
              ? "Zbývá jen dokončit poslední otázku. Když teď skončíš, kvíz se do výsledků nezapíše."
              : `Hotovo: ${answered} z ${plural(items.length, QUESTIONS)}. Odpovědi zůstanou uložené a na kartě Procvičování můžeš pokračovat, kde jsi skončil${young ? "a" : "/a"}.`}
          </p>
        </Modal>
      )}
    </main>
  );
}

interface Reveal {
  response: Response;
  outcome: GradeResult["outcome"];
}

/** Classes and label of an option after answering: your choice and the correct one. */
function optionState(id: string, item: QuizItem, reveal: Reveal | null): { cls: string; label: string } {
  if (!reveal || reveal.response.kind !== "choice") return { cls: "", label: "" };
  const q = item.question;
  const correct = q.type === "single-choice" || q.type === "multi-choice" ? q.answer.correct.includes(id) : false;
  const chosen = reveal.response.selected.includes(id);
  if (chosen && correct) return { cls: "chosen right", label: "✓ Tvoje odpověď, správně" };
  if (chosen) return { cls: "chosen wrong", label: "✗ Tvoje odpověď" };
  if (correct) return { cls: "right", label: "✓ Správná odpověď" };
  return { cls: "dim", label: "" };
}

function boolState(value: boolean, item: QuizItem, reveal: Reveal | null): { cls: string; label: string } {
  if (!reveal || reveal.response.kind !== "boolean" || item.question.type !== "true-false") return { cls: "", label: "" };
  const correct = item.question.answer.correct === value;
  const chosen = reveal.response.value === value;
  if (chosen && correct) return { cls: "chosen right", label: "✓ Tvoje odpověď, správně" };
  if (chosen) return { cls: "chosen wrong", label: "✗ Tvoje odpověď" };
  if (correct) return { cls: "right", label: "✓ Správná odpověď" };
  return { cls: "dim", label: "" };
}

/** Text without letters: an emoji picture or a number. Shown large, never read aloud (it would give the answer away). */
export function isPicture(text: string): boolean {
  return !/\p{L}/u.test(text);
}

function AnswerInput({ item, disabled, onSubmit, young, lang, reveal }: { item: QuizItem; disabled: boolean; onSubmit: (r: Response) => void; young: boolean; lang: string; reveal: Reveal | null }) {
  const q = item.question;
  const [text, setText] = useState("");
  const [multi, setMulti] = useState<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);
  const options = useMemo(() => {
    if (q.type !== "single-choice" && q.type !== "multi-choice") return [];
    const order = item.optionOrder ?? q.options.map((o) => o.id);
    return order.map((id) => q.options.find((o) => o.id === id)!).filter(Boolean);
  }, [item, q]);

  if (q.type === "true-false") {
    return (
      <div className="answers two">
        {([true, false] as const).map((v) => {
          const st = boolState(v, item, reveal);
          return (
            <button key={String(v)} className={`answer ${st.cls}`} disabled={disabled} onClick={() => onSubmit({ kind: "boolean", value: v })}>
              {v ? (young ? "👍 Ano" : "Pravda") : young ? "👎 Ne" : "Nepravda"}
              {st.label && <span className="answer-mark">{st.label}</span>}
            </button>
          );
        })}
      </div>
    );
  }
  if (q.type === "single-choice") {
    // Picture or number options: no read-aloud button, the voice would say the answer.
    const pictures = options.every((o) => isPicture(o.text));
    return (
      <div className={`answers ${pictures ? "pictures" : ""}`}>
        {options.map((o) =>
          {
            const st = optionState(o.id, item, reveal);
            return isPicture(o.text) ? (
              <button key={o.id} className={`answer picture ${st.cls}`} disabled={disabled} onClick={() => onSubmit({ kind: "choice", selected: [o.id] })} aria-label={st.label ? `${o.text} – ${st.label}` : undefined}>
                {o.text}
                {st.label && <span className="answer-mark">{st.cls.includes("wrong") ? "✗" : "✓"}</span>}
              </button>
            ) : (
              <div key={o.id} className="answer-row">
                <button className={`answer ${st.cls}`} disabled={disabled} onClick={() => onSubmit({ kind: "choice", selected: [o.id] })}>
                  {o.text}
                  {st.label && <span className="answer-mark">{st.label}</span>}
                </button>
                {young && !reveal && <SpeakButton text={o.text} lang={lang} />}
              </div>
            );
          },
        )}
      </div>
    );
  }
  if (q.type === "multi-choice") {
    return (
      <div className="answers">
        <p className="muted">Vyber všechny správné možnosti.</p>
        {options.map((o) => (
          <button
            key={o.id}
            className={`answer ${reveal ? optionState(o.id, item, reveal).cls : multi.has(o.id) ? "selected" : ""}`}
            aria-pressed={multi.has(o.id)}
            disabled={disabled}
            onClick={() => {
              const next = new Set(multi);
              if (next.has(o.id)) next.delete(o.id);
              else next.add(o.id);
              setMulti(next);
            }}
          >
            {o.text}
            {reveal && optionState(o.id, item, reveal).label && <span className="answer-mark">{optionState(o.id, item, reveal).label}</span>}
          </button>
        ))}
        <button className="btn primary big" disabled={disabled || multi.size === 0} onClick={() => onSubmit({ kind: "choice", selected: [...multi] })}>Hotovo</button>
      </div>
    );
  }
  const numeric = q.type === "numeric" || q.type === "quantity";
  return (
    <form
      className="answers"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) onSubmit({ kind: "text", value: text });
      }}
    >
      <input
        ref={inputRef}
        className="answer-input"
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={disabled}
        autoFocus
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        lang={lang}
        // Plain text keyboard on purpose: decimal keypads lack "-" and "/" on iOS.
        inputMode="text"
        placeholder={numeric ? (q.type === "quantity" ? "např. 1,5 m" : "číslo") : "odpověď"}
        aria-label="Odpověď"
      />
      {q.type === "open" && <p className="muted">Pak si odpověď porovnáš se vzorem.</p>}
      <button className="btn primary big" disabled={disabled || !text.trim()}>Odeslat</button>
    </form>
  );
}

function Results({ topic, answers, rewardMode, young, test, star, skin, grown, guide }: { topic: Topic; answers: AttemptAnswer[]; rewardMode: "percent" | "per-correct"; young: boolean; test: boolean; star: "none" | "pending" | "won" | "had"; skin: Skin; grown: SkillChange[]; guide: string | null }) {
  const navigate = useNavigate();
  const [line] = useState(() => {
    const s0 = summarize(answers, rewardMode);
    return resultLine(skin, s0.correct, s0.total - s0.review);
  });
  if (star !== "none") {
    const s = summarize(answers, rewardMode);
    const known = s.total - s.review;
    return (
      <main className="page results center-text">
        <h1>{TEXT[skin].doneTitle}</h1>
        <p className="lead">Dnes máš {outOf(s.correct, known)} správně.</p>
        {line && <p className="magic-line">{line}</p>}
        {corrected(answers) > 0 && <p className="corrected">Napodruhé správně: {corrected(answers)} ✓</p>}
      {guide && <GuideResult guide={guide} answers={answers} grown={grown} />}
        <SkillGrowth grown={grown} />
        <section className="daily-star card" role="status">
          {star === "won" && <><p className="stars">⭐</p><p><b>{TEXT[skin].starWon}</b></p></>}
          {star === "had" && <p>Dnešní hvězdu už máš. Další výzva bude zítra.</p>}
          {star === "pending" && <p className="muted">Ukládám…</p>}
        </section>
        <div className="stack">
          <button className="btn primary big" onClick={() => navigate("/", { replace: true })}>Hotovo</button>
          <button className="btn big" onClick={() => navigate(`/tema/${topic.id}?tab=practice`, { replace: true })}>Chci ještě procvičovat</button>
        </div>
      </main>
    );
  }
  const s = summarize(answers, rewardMode);
  const wrong = answers.filter((a) => a.outcome === "incorrect");
  return (
    <main className="page results center-text">
      <p className="stars" aria-hidden="true">{skin === "magic" ? (s.correct === s.total - s.review ? "✨🦉✨" : "🪄") : s.correct === s.total - s.review ? "🎉" : "💪"}</p>
      <h1>{young ? (s.correct === s.total ? "Všechno správně!" : "Hotovo, šikulko!") : `${s.correct} z ${s.total - s.review} správně`}</h1>
      {!young && s.total - s.review > 0 && <p className="big-number">{s.percent} %</p>}
      {line && <p className="magic-line">{line}</p>}
      {/* What the child managed alone and with help (ADR-019). */}
      {!young && answers.some((a) => a.hintLevel) && <p className="muted">Samostatně: {answers.filter((a) => a.outcome === "correct" && !a.hintLevel).length}, s nápovědou: {answers.filter((a) => a.outcome === "correct" && a.hintLevel).length}</p>}
      {corrected(answers) > 0 && <p className="corrected">Napodruhé správně: {corrected(answers)} ✓</p>}
      {guide && <GuideResult guide={guide} answers={answers} grown={grown} />}
      <SkillGrowth grown={grown} />

      {test && wrong.length > 0 && (
        <ul className="review-list">
          {wrong.map((a) => (
            <li key={a.questionId}>
              <p>{a.prompt}</p>
              <p><span className="bad">{a.response || "—"}</span> → <span className="good">{a.expected}</span></p>
            </li>
          ))}
        </ul>
      )}

      <div className="stack">
        {wrong.length > 0 && <button className="btn primary big" onClick={() => navigate(`/tema/${topic.id}/kviz/mistakes`, { replace: true })}>Opravit chyby</button>}
        <button className="btn big" onClick={() => navigate(`/tema/${topic.id}?tab=practice`, { replace: true })}>Zpět na téma</button>
        <button className="btn big" onClick={() => navigate("/", { replace: true })}>🏠 Domů</button>
      </div>
    </main>
  );
}

/** Hints revealed one by one; after each step the child can answer alone (ADR-019). */
function SteppedHints({ q, level, onLevel, young }: { q: Question; level: number; onLevel: (n: number) => void; young: boolean }) {
  const steps = hintSteps(q);
  const solution = q.explanation && steps.length > 0 ? q.explanation : undefined;
  if (steps.length === 0) return null;
  const shown = Math.min(level, steps.length);
  return (
    <section className="hints" aria-live="polite">
      {steps.slice(0, shown).map((h, i) => (
        <p key={i} className="hint-box"><span className="hint-step">{i + 1}.</span> {h}</p>
      ))}
      {level >= 4 && solution && <p className="hint-box solution">💡 {solution}</p>}
      {shown < steps.length ? (
        <button className="btn small ghost" onClick={() => onLevel(shown + 1)}>
          {shown === 0 ? "Nápověda" : "Další nápověda"}{steps.length > 1 ? ` (${shown + 1} z ${steps.length})` : ""}
        </button>
      ) : (
        solution && level < 4 && <button className="btn small ghost" onClick={() => onLevel(4)}>Ukázat postup</button>
      )}
      {shown > 0 && level < 4 && <p className="muted small">{young ? "Teď to zkus." : "Zkus odpovědět, nebo si vezmi další nápovědu."}</p>}
    </section>
  );
}

/** Which skills grew in this practice (ADR-019). Shown only when something changed or is new. */
function SkillGrowth({ grown }: { grown: SkillChange[] }) {
  if (grown.length === 0) return null;
  return (
    <section className="skill-growth card" aria-label="Dovednosti">
      <h2 className="section-title">Tvoje dovednosti</h2>
      <ul className="plain">
        {grown.map((g) => {
          const lv = LEVELS[g.after]!;
          return (
            <li key={g.skillId} className="row-between">
              <span>{g.title}</span>
              <span className={g.after > g.before ? "grew" : "muted"}>
                {g.after > g.before ? `${LEVELS[g.before]!.icon} → ${lv.icon} ${lv.name}` : `${lv.icon} ${lv.name}`}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Questions answered wrong first and right later in the same practice (ADR-020). */
function corrected(answers: AttemptAnswer[]): number {
  const wrong = new Set<string>();
  const fixed = new Set<string>();
  for (const a of answers) {
    if (a.outcome === "incorrect") wrong.add(a.questionId);
    else if (a.outcome === "correct" && wrong.has(a.questionId)) fixed.add(a.questionId);
  }
  return fixed.size;
}

/** The guide comments on a real improvement, otherwise a short closing line (ADR-021). */
function GuideResult({ guide, answers, grown }: { guide: string; answers: AttemptAnswer[]; grown: SkillChange[] }) {
  const up = grown.find((g) => g.after > g.before && g.before >= 1);
  let text: string;
  if (up) {
    const mine = answers.filter((a) => a.skillId === up.skillId);
    text = guideLine({ kind: "improved", skill: up.title, correct: mine.filter((a) => a.outcome === "correct").length, total: mine.length });
  } else text = guideLine({ kind: "done" });
  return <p className="guide-hello"><span className="guide-face" aria-hidden="true">{guide}</span><span className="guide-bubble">{text}</span></p>;
}
