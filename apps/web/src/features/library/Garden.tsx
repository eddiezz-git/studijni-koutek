// Les znalostí (ADR-021): one plant per skill, grows with mastery, never withers.
import { GAME_BADGES, effectiveLearning, type GameStats } from "@sk/practice";
import type { LearningSettings } from "@sk/schema";
import { loadGameStats } from "../../data/gameStats";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { SkillDoc } from "@sk/schema";
import { LEVELS, mastery, skillNeed, type SkillNeed } from "@sk/practice";
import { listSkills } from "../../data/skills";
import { todayIso } from "../../data/rewards";
import { addDays } from "@sk/practice";
import type { Topic } from "../../data/repo";
import { Modal } from "../../ui/Modal";
import { QUESTIONS, plural } from "../../ui/plural";
import { subjectMeta } from "../../ui/subjects";
import { DEFAULT_GUIDES } from "../../ui/guide";
import { StudentShell } from "./StudentShell";
import { useStudent } from "./student";
import { useRewards } from "./Challenge";
import { setOwnGuide } from "../../data/repo";
import { loadMath } from "../../data/math";
import { listChildHabits, listLogs, type Habit } from "../../data/habits";
import { notesOf } from "@sk/practice";
import { tableLevel, type MathState } from "@sk/practice";

/** Species by subject: the grown plant (levels 3–4). Levels 0–2 are seed, sprout, small plant. */
const SPECIES: Record<string, { grown: string; name: string }> = {
  matematika: { grown: "🌳", name: "dub" },
  "anglicky-jazyk": { grown: "🌻", name: "slunečnice" },
  prirodoveda: { grown: "🌲", name: "smrk" },
  prvouka: { grown: "🌲", name: "smrk" },
  "cesky-jazyk": { grown: "🌸", name: "třešeň" },
  vlastiveda: { grown: "🍎", name: "jabloň" },
};
export function plantIcon(subject: string, peak: number): string {
  if (peak <= 0) return "🌰";
  if (peak === 1) return "🌱";
  if (peak === 2) return "🌿";
  return SPECIES[subject]?.grown ?? "🌳";
}

interface Plant {
  id: string;
  title: string;
  subject: string;
  topic: Topic;
  doc?: SkillDoc;
  need: SkillNeed;
}

/** All skills of the child's topics, with mastery where it exists. */
export function plantsOf(topics: Topic[], skills: SkillDoc[], today: string): Plant[] {
  const byId = new Map(skills.map((k) => [k.skillId, k]));
  const out = new Map<string, Plant>();
  for (const t of topics) {
    for (const k of t.skills ?? []) {
      if (out.has(k.id)) continue;
      const d = byId.get(k.id);
      out.set(k.id, { id: k.id, title: k.title, subject: t.subject, topic: t, doc: d, need: skillNeed(d ? { id: k.id, title: k.title, events: d.events, level: d.level, peak: d.peak } : undefined, today) });
    }
  }
  return [...out.values()];
}

const needsWater = (p: Plant) => p.need === "problem" || p.need === "due";

/** Two questions of the skill: diagnostic/easier first when it goes badly. */
export function shortPracticeLink(p: Plant, n = 2): string | null {
  const qs = p.topic.questions.filter((q) => q.skillId === p.id);
  if (!qs.length) return null;
  const recent = new Set((p.doc?.events ?? []).slice(-6).map((e) => e.q.split("/")[1]));
  const sorted = [...qs].sort((a, b) => Number(recent.has(a.id)) - Number(recent.has(b.id)) || (p.need === "problem" ? (a.difficulty ?? 2) - (b.difficulty ?? 2) : (b.difficulty ?? 2) - (a.difficulty ?? 2)));
  const ids = sorted.slice(0, n).map((q) => q.id);
  return `/tema/${p.topic.id}/kviz/learn?n=${ids.length}&plan=${ids.join(",")}`;
}

/** One-time badges of games for the child's profile, with their exact conditions (ADR-028). */
function GameBadges({ grade, learning, mathBadges }: { grade: number; learning?: LearningSettings; mathBadges: Record<string, string> }) {
  const { familyId, studentId } = useStudent();
  const [stats, setStats] = useState<GameStats | null>(null);
  useEffect(() => {
    loadGameStats(familyId, studentId).then(setStats);
  }, [familyId, studentId]);
  if (!stats) return null;
  const profile = effectiveLearning(grade, learning).profile;
  const list = GAME_BADGES.filter((b) => b.profiles.includes(profile));
  const has = (b: (typeof list)[number]) => !!(b.mathBadge ? mathBadges[b.mathBadge] : stats.badges[b.id]);
  return (
    <section className="garden-bed">
      <h2 className="section-title"><span aria-hidden="true">🎖️</span> Odznaky z her</h2>
      <div className="game-badges">
        {list.map((b) => (
          <div key={b.id} className={`game-badge ${has(b) ? "earned" : ""}`}>
            <span className="badge-icon" aria-hidden="true">{has(b) ? b.icon : "🔒"}</span>
            <div><strong>{b.name}</strong><div className="muted small">{b.text}</div></div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Garden() {
  const { topics, familyId, studentId, profile } = useStudent();
  const [skills, setSkills] = useState<SkillDoc[] | null>(null);
  const [open, setOpen] = useState<Plant | null>(null);
  const [math, setMath] = useState<MathState | null>(null);
  const [music, setMusic] = useState<{ h: Habit; notes: number }[]>([]);
  useEffect(() => {
    listSkills(familyId, studentId).then(setSkills);
    loadMath(familyId, studentId).then(setMath);
    listChildHabits(familyId, studentId).then(async (hs) => setMusic(await Promise.all(hs.filter((h) => h.gamification && h.status !== "archived").map(async (h) => ({ h, notes: notesOf(await listLogs(familyId, studentId, h.id)) })))));
  }, [familyId, studentId]);
  const today = todayIso();
  const plants = plantsOf(topics ?? [], skills ?? [], today);
  const weekAgo = addDays(today, -7);
  const trained = plants.filter((p) => p.doc?.events.some((e) => e.d > weekAgo)).length;
  const bySubject = new Map<string, Map<string, Plant[]>>();
  for (const p of plants) {
    const s = bySubject.get(p.subject) ?? new Map<string, Plant[]>();
    s.set(p.topic.id, [...(s.get(p.topic.id) ?? []), p]);
    bySubject.set(p.subject, s);
  }
  const counts = [0, 1, 2, 3, 4].map((l) => plants.filter((p) => (p.doc?.peak ?? 0) === l).length);

  return (
    <StudentShell>
      <main className="page garden-page">
        <h1>Moje zahrada znalostí</h1>
        <p className="muted">Každá rostlinka je jedna dovednost. Roste, když trénuješ, a nikdy neuschne.</p>
        {skills === null ? (
          <p className="muted">Načítám…</p>
        ) : plants.length === 0 ? (
          <p className="empty-box">Zatím tu nic neroste. Až rodič přidá témata s dovednostmi, objeví se tu semínka.</p>
        ) : (
          <>
            <section className="garden-summary card">
              {LEVELS.map((l) => (
                <span key={l.level} className="garden-count" title={l.name}><span aria-hidden="true">{l.icon}</span> {counts[l.level]}</span>
              ))}
              {trained > 0 && <span className="muted">Tento týden v tréninku: {trained}</span>}
            </section>
            {[...bySubject.entries()].map(([subject, byTopic]) => {
              const m = subjectMeta(subject);
              return (
                <section key={subject} className={`garden-bed tone-${m.tone}`}>
                  <h2 className="section-title"><span aria-hidden="true">{m.icon}</span> {m.label}</h2>
                  {[...byTopic.entries()].map(([topicId, list]) => (
                    <div key={topicId} className="garden-row">
                      {byTopic.size > 1 && <h3 className="garden-topic">{list[0]!.topic.title}</h3>}
                      <div className="plants">
                        {list.map((p) => (
                          <button key={p.id} className={`plant level-${p.doc?.peak ?? 0}`} onClick={() => setOpen(p)} aria-label={`${p.title}: ${LEVELS[p.doc?.peak ?? 0]!.name}${needsWater(p) ? ", potřebuje zalít" : ""}`}>
                            <span className="plant-icon" aria-hidden="true">{plantIcon(p.subject, p.doc?.peak ?? 0)}{(p.doc?.peak ?? 0) >= 4 && <span className="bloom">✨</span>}</span>
                            {needsWater(p) && <span className="water" aria-hidden="true">💧</span>}
                            <span className="plant-name">{p.title}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </section>
              );
            })}
          </>
        )}
        {math && Object.keys(math.facts).some((k) => k.startsWith("m")) && (
          <section className="garden-bed tone-blue">
            <h2 className="section-title"><span aria-hidden="true">🧮</span> Stromy násobilek</h2>
            <div className="plants">
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
                const tl = tableLevel(math, n);
                return (
                  <Link key={n} to="/rozcvicka" className={`plant level-${tl.level}`} aria-label={`Násobilka ${n}: ${tl.mastered} z 10 spojů zvládnuto`}>
                    <span className="plant-icon" aria-hidden="true">{plantIcon("matematika", tl.level)}{tl.level >= 4 && <span className="bloom">✨</span>}</span>
                    <span className="plant-name">Násobilka {n}<br /><span className="muted small">{tl.mastered}/10</span></span>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
        {music.length > 0 && (
          <section className="garden-bed">
            <h2 className="section-title"><span aria-hidden="true">🎵</span> Hudební strom</h2>
            <div className="plants">
              {music.map(({ h, notes }) => (
                <Link key={h.id} to={`/navyk/${h.id}`} className="plant">
                  <span className="plant-icon" aria-hidden="true">{notes >= 30 ? "🌳" : notes >= 5 ? "🌿" : notes >= 1 ? "🌱" : "🌰"}</span>
                  <span className="plant-name">{h.icon} {h.title}<br /><span className="muted small">🎵 {notes}</span></span>
                </Link>
              ))}
            </div>
          </section>
        )}
        {profile && <GameBadges grade={profile.grade} learning={profile.learning} mathBadges={math?.badges ?? {}} />}
        <GuidePicker current={profile?.guide} familyId={familyId} studentId={studentId} />
        {open && <PlantDetail plant={open} onClose={() => setOpen(null)} />}
      </main>
    </StudentShell>
  );
}

function PlantDetail({ plant: p, onClose }: { plant: Plant; onClose: () => void }) {
  const peak = p.doc?.peak ?? 0;
  const level = p.doc?.level ?? 0;
  const st = p.doc ? mastery(p.doc.events, { level: p.doc.level, peak: p.doc.peak }) : null;
  const link = shortPracticeLink(p);
  const lv = LEVELS[level]!;
  const todo: Record<SkillNeed, string> = {
    new: "Tohle je zatím semínko. Vyzkoušej první příklady.",
    learning: "Ještě pár příkladů bez nápovědy a rostlinka povyroste.",
    problem: "Tady se to občas zamotá. Zkus pár příkladů, klidně s nápovědou.",
    due: "💧 Tahle rostlinka potřebuje trochu zalít. Zkusíme dva příklady?",
    fine: level >= 4 ? "Tohle máš zvládnuté. Občas si to připomeneme." : "Umíš to. Až to za pár dní zvládneš znovu, rozkvete.",
  };
  return (
    <Modal title={p.title} onClose={onClose}>
      <div className="plant-detail">
        <p className="plant-big" aria-hidden="true">{plantIcon(p.subject, peak)}{peak >= 4 && "✨"}</p>
        <p><b>{lv.icon} {lv.name}</b>{st?.fewData && p.doc ? " · zatím málo údajů" : ""}</p>
        {p.doc && (
          <p className="muted">
            Co už umíš: {plural(p.doc.totals.independent, QUESTIONS)} samostatně{st && st.independentDays > 1 ? `, ve ${st.independentDays} různých dnech` : ""}.
            {peak > level && " Rostlinka si svou velikost nechává, i když se teď něco nedaří."}
          </p>
        )}
        <p>{todo[p.need]}</p>
        {link ? <Link className="btn primary big" to={link}>{needsWater(p) ? "💧 Zalít – 2 příklady" : "Krátce procvičit"}</Link> : <p className="muted small">K této dovednosti zatím nejsou otázky.</p>}
        <p className="muted small">Téma: {p.topic.title}</p>
      </div>
    </Modal>
  );
}

/** The child picks a favourite animal as a guide: defaults plus animals from the forest collection. */
function GuidePicker({ current, familyId, studentId }: { current?: string; familyId: string; studentId: string }) {
  const rewards = useRewards();
  const { patchProfile } = useStudent();
  const [value, setValue] = useState(current ?? "");
  const own = rewards.collection.map((c) => c.animal);
  const options = [...new Set([...DEFAULT_GUIDES, ...own])];
  const choose = (g: string) => {
    setValue(g);
    patchProfile({ guide: g });
    void setOwnGuide(familyId, studentId, g);
  };
  return (
    <section className="card guide-picker">
      <h2 className="section-title">Můj průvodce</h2>
      <p className="muted small">Průvodce tě pozdraví a občas něco řekne. Můžeš si vybrat i zvířátko ze svého lesa.</p>
      <div className="row-tight wrap">
        {options.map((g) => (
          <button key={g} className={`animal-pick${value === g ? " on" : ""}`} aria-pressed={value === g} onClick={() => choose(g)} aria-label={`Průvodce ${g}`}>{g}</button>
        ))}
        <button className={`btn small${value === "none" ? " primary" : ""}`} aria-pressed={value === "none"} onClick={() => choose("none")}>Bez průvodce</button>
      </div>
    </section>
  );
}
