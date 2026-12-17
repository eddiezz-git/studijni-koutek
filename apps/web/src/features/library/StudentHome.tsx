import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { AttemptDoc, ProgressDoc } from "@sk/schema";
import { listAttempts, listProgress, type Topic } from "../../data/repo";
import { DailyChallenge, Forest, GardenTeaser, GuideHello, MathCard, useRewards, type RewardData } from "./Challenge";
import { KidMathCard, isBeginner } from "../math/KidMath";
import { QUESTIONS, TOPICS, plural } from "../../ui/plural";
import { SubjectChip, examText, isUpcoming, subjectMeta, vocative } from "../../ui/subjects";
import { StudentShell } from "./StudentShell";
import { recommend, type Recommendation } from "./recommend";
import { useStudent } from "./student";
import { HabitCards } from "../habits/HabitCard";
import { TEXT } from "../../ui/skin";

type Bucket = "upcoming" | "past" | "all";
type Sort = "exam" | "subject" | "title";
type View = "cards" | "table";

const VIEW_KEY = "sk.homeView";
/** Up to this many topics the home page shows plain cards without search and filters. */
const SIMPLE_LIMIT = 6;

function loadView(): View {
  try {
    const v = localStorage.getItem(VIEW_KEY);
    if (v === "cards" || v === "table") return v;
  } catch {
    /* storage unavailable */
  }
  return "cards";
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

interface HomeData {
  attempts: AttemptDoc[];
  progress: Record<string, ProgressDoc>;
  rewards: RewardData;
}

/** Attempts, per-topic progress and school grades of the signed-in child. */
function useHomeData(): HomeData {
  const { familyId, studentId } = useStudent();
  const [attempts, setAttempts] = useState<AttemptDoc[]>([]);
  const [progress, setProgress] = useState<Record<string, ProgressDoc>>({});
  const rewards = useRewards();
  useEffect(() => {
    listAttempts(familyId, studentId).then(setAttempts, () => setAttempts([]));
    listProgress(familyId, studentId).then(setProgress);
  }, [familyId, studentId]);
  return { attempts, progress, rewards };
}

export function StudentHome() {
  const { young, topics, profile } = useStudent();
  const data = useHomeData();
  const rec = useMemo(() => recommend(topics ?? [], data.progress, profile?.focus), [topics, data.progress, profile?.focus]);
  return young ? <YoungHome data={data} rec={rec} /> : <OlderHome data={data} rec={rec} />;
}

function Status() {
  const { topics, error, topicsFromCache } = useStudent();
  if (error) return <p className="error">Učivo se nepodařilo načíst. {error}</p>;
  if (topics === null) return <p className="muted">Načítám učivo…</p>;
  if (topics.length === 0)
    return <p className="empty-box">{topicsFromCache ? "Učivo zatím není stažené. Připoj se k internetu." : "Zatím tu není žádné učivo. Rodič ti ho připraví."}</p>;
  return null;
}

/* ── Older child ────────────────────────────────────────────────────── */

function OlderHome({ data, rec }: { data: HomeData; rec: Recommendation | null }) {
  const { topics, displayName, skin, profile } = useStudent();
  const all = topics ?? [];
  const { attempts, progress, rewards } = data;
  const percents = attempts.map(attemptPercent).filter((p): p is number => p !== null);
  const average = percents.length ? Math.round(percents.reduce((s, p) => s + p, 0) / percents.length) : null;
  return (
    <StudentShell attempts={attempts.length}>
      <main className="page wide">
        <section className="hero-plain">
          <h1>{TEXT[skin].greeting(vocative(displayName))}</h1>
        </section>
        <GuideHello attempts={attempts} rewards={rewards} />
        <DailyChallenge rec={rec} progress={progress} attempts={attempts} rewards={rewards} />
        <HabitCards />
        {isBeginner(profile) ? <KidMathCard /> : <MathCard />}

        <section className="stack">
          <div className="row-between">
            <h2 className="section-title">{TEXT[skin].topics}</h2>
            {all.length > 0 && <span className="muted">{plural(all.length, TOPICS)}</span>}
          </div>
          <Status />
          {all.length > SIMPLE_LIMIT ? <Library topics={all} progress={progress} /> : all.length > 0 && <TopicCards topics={sortForHome(all)} progress={progress} />}
        </section>

        <section className="stat-row compact" aria-label="Moje statistiky">
          <Link to="/vysledky" className="stat stat-link"><strong>{attempts.length}</strong><span>Splněné kvízy</span></Link>
          <div className="stat"><strong>{average === null ? "–" : `${average} %`}</strong><span>Průměr kvízů</span></div>
        </section>
        <GardenTeaser rewards={rewards} />
        <Forest attempts={attempts} rewards={rewards} />
      </main>
    </StudentShell>
  );
}

/** Upcoming tests first (nearest first), then topics without a date, past tests last. */
function sortForHome(list: Topic[]): Topic[] {
  const rank = (t: Topic) => (bucketOf(t) === "upcoming" ? 0 : bucketOf(t) === null ? 1 : 2);
  return [...list].sort((a, b) => rank(a) - rank(b) || (a.examRef?.date ?? "").localeCompare(b.examRef?.date ?? "") || a.title.localeCompare(b.title, "cs"));
}

/** Bigger library: all topics by default, search and filters under a secondary control. */
function Library({ topics, progress }: { topics: Topic[]; progress: Record<string, ProgressDoc> }) {
  const [open, setOpen] = useState(false);
  const [bucket, setBucket] = useState<Bucket>("all");
  const [subject, setSubject] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort>("exam");
  const [view, setView] = useState<View>(loadView);
  const narrow = useNarrow();
  const shownView: View = narrow || !open ? "cards" : view;

  const counts = {
    upcoming: topics.filter((t) => bucketOf(t) === "upcoming").length,
    past: topics.filter((t) => bucketOf(t) === "past").length,
    all: topics.length,
  };
  const inBucket = topics.filter((t) => bucket === "all" || bucketOf(t) === bucket);
  const subjects = useMemo(() => {
    const m = new Map<string, number>();
    inBucket.forEach((t) => m.set(t.subject, (m.get(t.subject) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => subjectMeta(a[0]).label.localeCompare(subjectMeta(b[0]).label, "cs"));
  }, [inBucket]);
  const activeSubject = subjects.some(([s]) => s === subject) ? subject : "";
  const q = search.trim().toLocaleLowerCase("cs");
  const filtered = inBucket
    .filter((t) => !activeSubject || t.subject === activeSubject)
    .filter((t) => !q || `${t.title} ${subjectMeta(t.subject).label} ${t.description ?? ""}`.toLocaleLowerCase("cs").includes(q));
  const visible =
    sort === "exam"
      ? sortForHome(filtered)
      : [...filtered].sort((a, b) =>
          sort === "subject" ? subjectMeta(a.subject).label.localeCompare(subjectMeta(b.subject).label, "cs") || a.title.localeCompare(b.title, "cs") : a.title.localeCompare(b.title, "cs"),
        );

  const changeView = (v: View) => {
    setView(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* storage unavailable */
    }
  };

  return (
    <div className="stack">
      <button className="btn small ghost filter-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        🔎 {open ? "Skrýt hledání a třídění" : "Hledat a třídit"}
      </button>
      {open && (
        <div className="library-tools stack">
          <input className="search" type="search" placeholder="Hledat téma (např. Les, Matematika)" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Hledat téma" />
          <div className="seg-tabs" role="tablist" aria-label="Termín písemky">
            {([
              ["all", "📚", "Všechny"],
              ["upcoming", "📅", "Nadcházející"],
              ["past", "🗂️", "Proběhlé"],
            ] as const).map(([b, icon, label]) => (
              <button key={b} role="tab" aria-selected={bucket === b} className={bucket === b ? "on" : ""} onClick={() => setBucket(b)}>
                <span className="ico" aria-hidden="true">{icon}</span> {label} <span className="count">{counts[b]}</span>
              </button>
            ))}
          </div>
          {subjects.length > 1 && (
            <div className="chips" aria-label="Předměty">
              <button className={!activeSubject ? "chip on" : "chip"} onClick={() => setSubject("")}>Všechny předměty ({inBucket.length})</button>
              {subjects.map(([s, n]) => (
                <button key={s} className={activeSubject === s ? "chip on" : "chip"} onClick={() => setSubject(s)}>
                  <span aria-hidden="true">{subjectMeta(s).icon}</span> {subjectMeta(s).label} ({n})
                </button>
              ))}
            </div>
          )}
          <div className="row-tight wrap">
            <label className="row-tight muted">
              Seřadit:
              <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                <option value="exam">Podle termínu</option>
                <option value="subject">Předmět (A–Z)</option>
                <option value="title">Název (A–Z)</option>
              </select>
            </label>
            {!narrow && (
              <div className="toggle" role="radiogroup" aria-label="Zobrazení">
                <button role="radio" aria-checked={view === "cards"} className={view === "cards" ? "on" : ""} onClick={() => changeView("cards")}>▦ Karty</button>
                <button role="radio" aria-checked={view === "table"} className={view === "table" ? "on" : ""} onClick={() => changeView("table")}>☰ Tabulka</button>
              </div>
            )}
          </div>
        </div>
      )}
      {visible.length === 0 ? <p className="empty-box">Nic tu není. Zkus jiný filtr.</p> : shownView === "table" ? <TopicTable topics={visible} progress={progress} /> : <TopicCards topics={visible} progress={progress} />}
    </div>
  );
}

function Materials({ t }: { t: Topic }) {
  return (
    <span className="materials" title={`${plural(t.questions.length, QUESTIONS)}, ${plural(t.flashcards.length, ["kartička", "kartičky", "kartiček"])}, ${plural(t.notes.length, ["výpisek", "výpisky", "výpisků"])}`}>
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

function YoungHome({ data, rec }: { data: HomeData; rec: Recommendation | null }) {
  const { topics, displayName, avatar, profile } = useStudent();
  return (
    <StudentShell>
      <main className="page">
        <section className="hero card young-hero">
          <span className="hero-avatar" aria-hidden="true">{avatar}</span>
          <div>
            <h1>Ahoj {vocative(displayName)}!</h1>
          </div>
        </section>
        <GuideHello attempts={data.attempts} rewards={data.rewards} />
        <DailyChallenge rec={rec} progress={data.progress} attempts={data.attempts} rewards={data.rewards} />
        <HabitCards />
        {isBeginner(profile) ? <KidMathCard /> : <MathCard />}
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
        <GardenTeaser rewards={data.rewards} />
        <Forest attempts={data.attempts} rewards={data.rewards} />
        {profile?.showGrades && <Link className="btn" to="/znamky">📊 Moje známky</Link>}
      </main>
    </StudentShell>
  );
}
