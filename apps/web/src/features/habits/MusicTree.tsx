// Hudební strom (ADR-024): music notes and unlocked decorations, separate from study stars.
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { milestoneName, milestonesOf, nextMilestone, notesOf, type HabitLog } from "@sk/practice";
import { getUnlocked, listChildHabits, listLogs, type Habit } from "../../data/habits";
import { StudentShell } from "../library/StudentShell";
import { useStudent } from "../library/student";

export function MusicTreeView({ habit: h, logs, unlocked }: { habit: Habit; logs: HabitLog[]; unlocked: Record<string, string> }) {
  const notes = notesOf(logs);
  const list = milestonesOf(h);
  const reached = list.filter((m) => unlocked[m.id] || notes >= m.at);
  const stage = reached[reached.length - 1];
  const next = nextMilestone(notes, list);
  return (
    <section className="music-tree card">
      <div className="music-scene" aria-hidden="true">
        <span className="scene-main">{stage ? (reached.length >= 5 ? "🌳" : reached.length >= 2 ? "🌿" : "🌱") : "🌰"}</span>
        <span className="scene-deco">{reached.map((m) => m.icon).join(" ")}</span>
      </div>
      <p><b>🎵 {notes} {notes === 1 ? "notička" : notes >= 2 && notes <= 4 ? "notičky" : "notiček"}</b> <span className="muted small">– jedna za každý den, kdy jsi doma trénoval(a).</span></p>
      {next && <p className="muted">Do odměny „{milestoneName(next.m, h)}“ {next.m.icon} chybí {next.left} {next.left === 1 ? "trénink" : next.left < 5 ? "tréninky" : "tréninků"}.</p>}
      <ol className="milestones">
        {list.map((m) => {
          const on = !!unlocked[m.id] || notes >= m.at;
          return <li key={m.id} className={on ? "on" : ""}><span aria-hidden="true">{on ? m.icon : "🔒"}</span> <b>{milestoneName(m, h)}</b> <span className="muted small">{m.at} {m.at === 1 ? "trénink" : m.at < 5 ? "tréninky" : "tréninků"}</span></li>;
        })}
      </ol>
    </section>
  );
}

export function MusicTreePage() {
  const { habitId } = useParams();
  const { familyId, studentId } = useStudent();
  const [data, setData] = useState<{ h: Habit; logs: HabitLog[]; unlocked: Record<string, string> } | null | undefined>(undefined);
  useEffect(() => {
    (async () => {
      const h = (await listChildHabits(familyId, studentId)).find((x) => x.id === habitId);
      if (!h) return setData(null);
      setData({ h, logs: await listLogs(familyId, studentId, h.id), unlocked: await getUnlocked(familyId, studentId, h.id) });
    })();
  }, [familyId, studentId, habitId]);
  return (
    <StudentShell>
      <main className="page">
        <Link to="/">← Zpět</Link>
        {data === undefined ? <p className="muted">Načítám…</p> : data === null ? <p>Aktivita nenalezena.</p> : (
          <>
            <h1>{data.h.icon} Hudební strom</h1>
            <MusicTreeView habit={data.h} logs={data.logs} unlocked={data.unlocked} />
          </>
        )}
      </main>
    </StudentShell>
  );
}
