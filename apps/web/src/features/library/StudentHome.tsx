import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { AttemptDoc, ProgressDoc } from "@sk/schema";
import { listAttempts, listProgress, type Topic } from "../../data/repo";
import { listGrades, type Grade } from "../../data/school";
import { gradeAverage } from "@sk/schema";
import { formatAverage } from "../grades/GradesView";
import { SubjectChip, examText, isUpcoming, subjectMeta, vocative } from "../../ui/subjects";
import { StudentShell } from "./StudentShell";
import { useStudent } from "./student";

type Bucket = "upcoming" | "past" | "all";
type Sort = "exam" | "subject" | "title";
type View = "cards" | "table";

const VIEW_KEY = "sk.homeView";

function loadView(): View {
  try {
    const v = localStorage.getItem(VIEW_KEY);
    if (v === "cards" || v === "table") return v;
  } catch {
    /* storage unavailable */
  }
  return window.matchMedia("(min-width: 760px)").matches ? "table" : "cards";
}

function useNarrow(): boolean {
  const query = "(max-width: 700px)";
  const [narrow, setNarrow] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setNarrow(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return narrow;
}

function bucketOf(t: Topic): Exclude<Bucket, "all"> | null {
  const d = t.examRef?.date;
  if (!d) return null;
  return isUpcoming(d) ? "upcoming" : "past";
}

/** Percent of an attempt without answers waiting for a parent (same as the quiz result). */
export function attemptPercent(a: AttemptDoc): number | null {
  const gradable = a.answers.filter((x) => x.outcome !== "review").length;
  return gradable > 0 ? Math.round((a.score.correct / gradable) * 100) : null;
}

/** Shared data for both home variants: attempts and per-topic progress. */
function useHomeData() {
  const { familyId, studentId } = useStudent();
  const [attempts, setAttempts] = useState<AttemptDoc[]>([]);
  const [progress, setProgress] = useState<Record<string, ProgressDoc>>({});
  const [grades, setGrades] = useState<Grade[]>([]);
  useEffect(() => {
    listAttempts(familyId, studentId).then(setAttempts, () => setAttempts([]));
    listProgress(familyId, studentId).then(setProgress);
    listGrades(familyId, studentId).then(setGrades);
  }, [familyId, studentId]);
  return { attempts, progress, grades };
}

export function StudentHome() {
  const { young } = useStudent();
  const data = useHomeData();
  return young ? <YoungHome {...data} /> : <OlderHome {...data} />;
}

function Status() {
  const { topics, error, topicsFromCache } = useStudent();
  if (error) return <p className="error">Učivo se nepodařilo načíst. {error}</p>;
  if (topics === null) return <p className="muted">Načítám učivo…</p>;
  if (topics.length === 0)
    return <p className="empty-box">{topicsFromCache ? "Učivo zatím není stažené. Připoj se k internetu." : "Zatím tu není žádné učivo."}</p>;
  return null;
}

/* ── Older child: overview, filters, cards or table ─────────────────── */

/** "Známky ze školy" tile: weighted average and count, links to the grades page. */
function GradesTile({ grades }: { grades: Grade[] }) {
  if (!grades.length) return null;
  const { average, count } = gradeAverage(grades);
  return (
    <Link to="/znamky" className="stat good stat-link">
      <strong>🏅 Ø {formatAverage(average)} ({count}×)</strong>
      <span>Známky ze školy</span>
    </Link>
  );
}

function OlderHome({ attempts, progress, grades }: { attempts: AttemptDoc[]; progress: Record<string, ProgressDoc>; grades: Grade[] }) {
  const { topics, displayName } = useStudent();
  const all = topics ?? [];
  const counts = {
    upcoming: all.filter((t) => bucketOf(t) === "upcoming").length,
    past: all.filter((t) => bucketOf(t) === "past").length,
    all: all.length,
  };
  const [bucket, setBucket] = useState<Bucket | null>(null);
  const activeBucket: Bucket = bucket ?? (counts.upcoming > 0 ? "upcoming" : "all");
  const [subject, setSubject] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort>("exam");
  const [view, setView] = useState<View>(loadView);
  const narrow = useNarrow();
  const shownView: View = narrow ? "cards" : view;

  const changeView = (v: View) => {
    setView(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* storage unavailable */
    }
  };

  const inBucket = all.filter((t) => activeBucket === "all" || bucketOf(t) === activeBucket);
  const subjects = useMemo(() => {
    const m = new Map<string, number>();
    inBucket.forEach((t) => m.set(t.subject, (m.get(t.subject) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => subjectMeta(a[0]).label.localeCompare(subjectMeta(b[0]).label, "cs"));
  }, [inBucket]);
  const activeSubject = subjects.some(([s]) => s === subject) ? subject : "";

  const q = search.trim().toLocaleLowerCase("cs");
  const visible = inBucket
    .filter((t) => !activeSubject || t.subject === activeSubject)
    .filter((t) => !q || `${t.title} ${subjectMeta(t.subject).label} ${t.description ?? ""}`.toLocaleLowerCase("cs").includes(q))
    .sort((a, b) => {
      if (sort === "subject") return subjectMeta(a.subject).label.localeCompare(subjectMeta(b.subject).label, "cs") || a.title.localeCompare(b.title, "cs");
      if (sort === "title") return a.title.localeCompare(b.title, "cs");
      const da = a.examRef?.date ?? "9999";
      const db = b.examRef?.date ?? "9999";
      return activeBucket === "past" ? db.localeCompare(da) : da.localeCompare(db);
    });

  const finished = attempts.length;
  const percents = attempts.map(attemptPercent).filter((p): p is number => p !== null);
  const average = percents.length ? Math.round(percents.reduce((s, p) => s + p, 0) / percents.length) : null;
  const stars = attempts.reduce((s, a) => s + (a.stars ?? 0), 0);

  return (
    <StudentShell attempts={finished}>
      <main className="page wide">
        <section className="hero card">
          <h1>Ahoj {vocative(displayName)}! Jdeme trénovat?</h1>
          <p className="muted">Vyber si téma, projdi výpisky a kartičky a pak si vyzkoušej kvíz.</p>
          <div className="stat-row">
            <GradesTile grades={grades} />
            <div className="stat"><strong>{finished}</strong><span>Splněné kvízy</span></div>
            <div className="stat"><strong>{average === null ? "–" : `${average} %`}</strong><span>Průměr</span></div>
            <div className="stat"><strong>{stars} ⭐</strong><span>Získané hvězdy</span></div>
          </div>
        </section>

        <section className="stack">
          <div className="row-between">
            <h2 className="section-title">Studijní témata a kvízy</h2>
            <input className="search" type="search" placeholder="Hledat téma (např. Les, Matematika)" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Hledat téma" />
          </div>

          <div className="seg-tabs" role="tablist" aria-label="Termín písemky">
            {([
              ["upcoming", "📅", "Nadcházející"],
              ["past", "🗂️", "Proběhlé"],
              ["all", "📚", "Všechny"],
            ] as const).map(([b, icon, label]) => (
              <button key={b} role="tab" aria-selected={activeBucket === b} className={activeBucket === b ? "on" : ""} onClick={() => setBucket(b)}>
                <span className="ico" aria-hidden="true">{icon}</span> {label} <span className="count">{counts[b]}</span>
              </button>
            ))}
          </div>

          {subjects.length > 0 && (
            <div className="chips" aria-label="Předměty">
              <button className={!activeSubject ? "chip on" : "chip"} onClick={() => setSubject("")}>Všechny předměty ({inBucket.length})</button>
              {subjects.map(([s, n]) => {
                const m = subjectMeta(s);
                return (
                  <button key={s} className={activeSubject === s ? "chip on" : "chip"} onClick={() => setSubject(s)}>
                    <span aria-hidden="true">{m.icon}</span> {m.label} ({n})
                  </button>
                );
              })}
            </div>
          )}

          <div className="row-between toolbar">
            <span className="muted">{visible.length} {visible.length === 1 ? "téma" : visible.length >= 2 && visible.length <= 4 ? "témata" : "témat"}</span>
            <div className="row-tight wrap">
              <label className="row-tight muted">
                Seřadit:
                <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                  <option value="exam">Podle termínu</option>
                  <option value="subject">Předmět (A–Z)</option>
                  <option value="title">Název (A–Z)</option>
                </select>
              </label>
              {!narrow && <div className="toggle" role="radiogroup" aria-label="Zobrazení">
                <button role="radio" aria-checked={view === "cards"} className={view === "cards" ? "on" : ""} onClick={() => changeView("cards")}>▦ Karty</button>
                <button role="radio" aria-checked={view === "table"} className={view === "table" ? "on" : ""} onClick={() => changeView("table")}>☰ Tabulka</button>
              </div>}
            </div>
          </div>

          <Status />
          {topics && topics.length > 0 && visible.length === 0 && (
            <p className="empty-box">{activeBucket === "upcoming" ? "Žádná písemka se nechystá. Zkus záložku Všechny." : "Nic tu není. Zkus jiný filtr."}</p>
          )}

          {visible.length > 0 && (shownView === "table" ? <TopicTable topics={visible} progress={progress} /> : <TopicCards topics={visible} progress={progress} />)}
        </section>
      </main>
    </StudentShell>
  );
}

function Materials({ t }: { t: Topic }) {
  return (
    <span className="materials" title={`${t.questions.length} otázek, ${t.flashcards.length} kartiček, ${t.notes.length} výpisků`}>
      <span>❓ {t.questions.length}</span>
      <span>🃏 {t.flashcards.length}</span>
      <span>📝 {t.notes.length}</span>
    </span>
  );
}

function Record({ p }: { p?: ProgressDoc }) {
  if (p?.bestPercent === undefined) return <span className="record none">zatím nic</span>;
  const medal = p.bestPercent >= 90 ? "🥇" : p.bestPercent >= 75 ? "🥈" : p.bestPercent >= 50 ? "🥉" : "🎯";
  return <span className="record">{medal} {p.bestPercent} %</span>;
}

function Actions({ t }: { t: Topic }) {
  return (
    <span className="actions">
      {t.notes.length > 0 && <Link className="btn small" to={`/tema/${t.id}?tab=notes`}>📖 Výpisky</Link>}
      {t.flashcards.length > 0 && t.notes.length === 0 && <Link className="btn small" to={`/tema/${t.id}?tab=cards`}>🃏 Kartičky</Link>}
      <Link className="btn small primary" to={`/tema/${t.id}?tab=practice`}>🚀 Kvíz</Link>
    </span>
  );
}

function ExamBadge({ t }: { t: Topic }) {
  const text = examText(t.examRef?.date);
  if (!text) return null;
  const upcoming = isUpcoming(t.examRef?.date);
  return <span className={`exam-badge ${upcoming ? "soon" : "past"}`}>{upcoming ? "📅 písemka " : "proběhla "}{text}</span>;
}

function TopicTable({ topics, progress }: { topics: Topic[]; progress: Record<string, ProgressDoc> }) {
  return (
    <div className="table-wrap">
      <table className="data topics">
        <thead>
          <tr>
            <th>Předmět</th>
            <th>Téma</th>
            <th>Materiály</th>
            <th>Rekord</th>
            <th className="center-cell">Akce</th>
          </tr>
        </thead>
        <tbody>
          {topics.map((t) => (
            <tr key={t.id}>
              <td><SubjectChip subject={t.subject} /></td>
              <td>
                <Link to={`/tema/${t.id}`} className="topic-link">{t.title}</Link>
                <div><ExamBadge t={t} /></div>
              </td>
              <td><Materials t={t} /></td>
              <td><Record p={progress[t.id]} /></td>
              <td className="center-cell"><Actions t={t} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TopicCards({ topics, progress }: { topics: Topic[]; progress: Record<string, ProgressDoc> }) {
  return (
    <div className="topic-grid">
      {topics.map((t) => (
        <article key={t.id} className="topic-card">
          <div className="card-head">
            <SubjectChip subject={t.subject} />
            <Record p={progress[t.id]} />
          </div>
          <Link to={`/tema/${t.id}`} className="title topic-link">{t.title}</Link>
          <ExamBadge t={t} />
          <div className="card-foot">
            <Materials t={t} />
            <Actions t={t} />
          </div>
        </article>
      ))}
    </div>
  );
}

/* ── Younger child: big picture cards, no filters ───────────────────── */

function YoungHome({ attempts, grades }: { attempts: AttemptDoc[]; progress: Record<string, ProgressDoc>; grades: Grade[] }) {
  const { topics, displayName, avatar } = useStudent();
  const stars = attempts.reduce((s, a) => s + (a.stars ?? 0), 0);
  return (
    <StudentShell>
      <main className="page">
        <section className="hero card young-hero">
          <span className="hero-avatar" aria-hidden="true">{avatar}</span>
          <div>
            <h1>Ahoj {vocative(displayName)}!</h1>
            <p className="stars-total">{stars} ⭐</p>
          </div>
          <div className="young-grades"><GradesTile grades={grades} /></div>
        </section>
        <Status />
        <div className="topic-grid">
          {(topics ?? []).map((t) => {
            const m = subjectMeta(t.subject);
            const icon = [...t.title].find((ch) => /\p{Extended_Pictographic}/u.test(ch)) ?? m.icon;
            return (
              <Link key={t.id} to={`/tema/${t.id}`} className={`topic-card young tone-${m.tone}`}>
                <span className="young-icon" aria-hidden="true">{icon}</span>
                <span className="title">{t.title.replace(icon, "").trim()}</span>
              </Link>
            );
          })}
        </div>
      </main>
    </StudentShell>
  );
}
