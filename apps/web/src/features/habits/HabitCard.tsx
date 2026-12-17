// Moje návyky – child card on the home page (ADR-024).
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  STATE_ICON, milestonesOf, milestoneName, newlyUnlocked, nextMilestone, notesOf, planOf, pragueDate, reachedGoal, weekProgress, weekView, words,
  type DurationCat, type HabitLog, type Mood,
} from "@sk/practice";
import { clearLog, getUnlocked, listChildHabits, listLogs, saveLog, saveUnlocked, type Habit } from "../../data/habits";
import { useStudent } from "../library/student";
import { Modal } from "../../ui/Modal";

const DAY = ["Po", "Út", "St", "Čt", "Pá", "So", "Ne"];
export const MOODS: { id: Mood; icon: string; label: string }[] = [
  { id: "great", icon: "😊", label: "Skvěle" }, { id: "good", icon: "🙂", label: "Dobře" }, { id: "ok", icon: "😐", label: "Šlo to" }, { id: "hard", icon: "😅", label: "Bylo to těžké" },
];
export const DURATIONS: { id: DurationCat | "custom" | "none"; label: string }[] = [
  { id: "lt5", label: "Méně než 5 min" }, { id: "5", label: "5 min" }, { id: "10", label: "10 min" }, { id: "15", label: "15 min" }, { id: "20+", label: "20 min a více" }, { id: "custom", label: "Vlastní čas" }, { id: "none", label: "Nechci zadávat" },
];

export function HabitCards() {
  const { familyId, studentId } = useStudent();
  const [habits, setHabits] = useState<Habit[]>([]);
  useEffect(() => {
    listChildHabits(familyId, studentId).then((hs) => setHabits(hs.filter((h) => h.status === "active")));
  }, [familyId, studentId]);
  return <>{habits.map((h) => <HabitCard key={h.id} habit={h} />)}</>;
}

function HabitCard({ habit: h }: { habit: Habit }) {
  const { familyId, studentId } = useStudent();
  const w = words(h);
  const [logs, setLogs] = useState<HabitLog[] | null>(null);
  const [details, setDetails] = useState<string | null>(null); // date being detailed
  const [fix, setFix] = useState<string | null>(null);
  const [timer, setTimer] = useState(false);
  const [reward, setReward] = useState<string | null>(null);
  const today = pragueDate();
  useEffect(() => {
    listLogs(familyId, studentId, h.id).then(setLogs);
    if (localStorage.getItem(timerKey(studentId, h.id))) setTimer(true);
  }, [familyId, studentId, h.id]);
  if (!logs) return null;
  const byDate = new Map(logs.map((l) => [l.date, l]));
  const todayLog = byDate.get(today);
  const plan = planOf(h, today);
  const week = weekView(h, byDate, today);
  const prog = weekProgress(h, byDate, today);
  const notes = notesOf(logs);
  const next = nextMilestone(notes, milestonesOf(h));

  const write = async (date: string, patch: Partial<HabitLog> | null) => {
    const prev = byDate.get(date);
    let nextLogs: HabitLog[];
    if (patch === null) {
      await clearLog(familyId, studentId, h.id, date).catch(() => undefined);
      nextLogs = logs.filter((l) => l.date !== date);
    } else {
      const log: HabitLog = { ...(prev ?? {}), ...patch, habitId: h.id, date, by: "child", updatedAt: new Date().toISOString() } as HabitLog;
      for (const k of Object.keys(log) as (keyof HabitLog)[]) if (log[k] === undefined) delete log[k];
      await saveLog(familyId, studentId, log).catch(() => undefined);
      nextLogs = [...logs.filter((l) => l.date !== date), log].sort((a, b) => a.date.localeCompare(b.date));
    }
    setLogs(nextLogs);
    if (h.gamification) {
      const unlocked = await getUnlocked(familyId, studentId, h.id);
      const fresh = newlyUnlocked(notesOf(nextLogs), unlocked, milestonesOf(h));
      if (fresh.length) {
        await saveUnlocked(familyId, studentId, h.id, { ...unlocked, ...Object.fromEntries(fresh.map((id) => [id, today])) });
        const m = milestonesOf(h).find((x) => x.id === fresh[fresh.length - 1])!;
        setReward(`${m.icon} Nová odměna: ${milestoneName(m, h)}!`);
      }
    }
  };
  const playedToday = async (extra: Partial<HabitLog> = {}) => {
    await write(today, { home: "done", ...extra });
    setDetails(today);
  };

  const status = (() => {
    if (todayLog?.home === "done") {
      const g = reachedGoal(h, todayLog);
      return g === false ? "Dnes hotovo ✓ I krátké hraní se počítá." : g ? `Dnes hotovo ✓ Doporučených ${h.minMinutes} minut máš splněno.` : "Dnes hotovo ✓";
    }
    if (todayLog?.home === "not") return "Dnes to nevyšlo. Zítra můžeš zase pokračovat.";
    if (plan === "club") return todayLog?.club === "attended" ? "Kroužek máš za sebou 🎵" : todayLog?.club === "cancelled" ? "Kroužek dnes nebyl. Zahrát si můžeš doma, ale nemusíš." : `🎹 ${w.clubToday}`;
    if (plan === "excused") return "Dnes máš omluveno 🌴";
    if (plan === "free") return "Dnes máš volno.";
    if (plan === "before") return "Sledování začne brzy.";
    return `Dnes si zahraj alespoň ${h.minMinutes}–${h.maxMinutes} minut.`;
  })();

  return (
    <section className="habit-card card" aria-label={h.title}>
      <div className="row-between">
        <h2 className="section-title"><span aria-hidden="true">{h.icon}</span> {h.words?.card ?? h.title}</h2>
        {h.gamification && <Link to={`/navyk/${h.id}`} className="notes-link">🎵 {notes}</Link>}
      </div>
      <p className="habit-status">{status}</p>
      <ol className="week-strip" aria-label="Tento týden">
        {week.map((d, k) => (
          <li key={d.date} className={`wday ${d.date === today ? "today" : ""} ${d.date > today ? "future" : ""} s-${d.state}`}>
            <button disabled={d.date > today || d.state === "before"} onClick={() => setFix(d.date)} aria-label={`${DAY[k]} ${d.date}: ${stateText(d.state)}`}>
              <span className="wday-name">{DAY[k]}</span>
              <span className="wday-icon" aria-hidden="true">{STATE_ICON[d.state]}</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="habit-actions">
        {plan === "club" && !todayLog?.club && todayLog?.home !== "done" ? (
          <>
            <button className="btn primary" onClick={() => void write(today, { club: "attended" })}>{w.clubAttended}</button>
            <button className="btn" onClick={() => void write(today, { club: "cancelled" })}>{w.clubCancelled}</button>
            <button className="btn ghost" onClick={() => void playedToday()}>{w.extra}</button>
          </>
        ) : !todayLog?.home && (plan === "home" || plan === "free" || plan === "club" || plan === "excused") ? (
          <>
            <button className="btn primary" onClick={() => void playedToday()}>✅ {w.done}</button>
            <button className="btn" onClick={() => setTimer(true)}>⏱️ Spustit časovač</button>
            {plan === "home" && <button className="btn ghost" onClick={() => void write(today, { home: "not" })}>🌙 {w.notDone}</button>}
          </>
        ) : (
          <>
            {todayLog?.home === "done" && <button className="btn small" onClick={() => setDetails(today)}>Doplnit délku a hodnocení</button>}
            <button className="link-btn small" onClick={() => setFix(today)}>Opravit</button>
          </>
        )}
      </div>
      {prog.planned > 0 && <p className="muted small">Tento týden už máš za sebou {prog.done} z {prog.planned} {prog.planned === 1 ? "tréninku" : "tréninků"}.{prog.praise ? ` ${prog.praise}` : ""}</p>}
      {h.gamification && next && <p className="muted small">Do odměny „{milestoneName(next.m, h)}“ {next.m.icon} chybí {next.left} {next.left === 1 ? "trénink" : next.left < 5 ? "tréninky" : "tréninků"}.</p>}
      {reward && <p className="reward-toast" role="status">{reward}</p>}

      {details && <DetailsDialog habit={h} log={byDate.get(details)} onSave={(p) => { void write(details, p); setDetails(null); }} onClose={() => setDetails(null)} />}
      {fix && <FixDialog habit={h} date={fix} log={byDate.get(fix)} onPick={(p) => { void write(fix, p); setFix(null); }} onClose={() => setFix(null)} />}
      {timer && <TimerDialog habit={h} studentId={studentId} onSave={(minutes) => { setTimer(false); void playedToday({ minutes }); }} onClose={() => setTimer(false)} />}
    </section>
  );
}

function stateText(s: string): string {
  return ({ done: "splněno", "club-day": "den kroužku", "club-attended": "kroužek proběhl", pending: "čeká na splnění", not: "dnes necvičeno", excused: "omluveno", free: "volno", future: "ještě nebyl", before: "před začátkem", "missed-unrecorded": "bez záznamu" } as Record<string, string>)[s] ?? s;
}

function DetailsDialog({ habit: h, log, onSave, onClose }: { habit: Habit; log?: HabitLog; onSave: (p: Partial<HabitLog>) => void; onClose: () => void }) {
  const w = words(h);
  const [dur, setDur] = useState<string>(log?.minutes != null ? "custom" : log?.cat ?? "none");
  const [custom, setCustom] = useState(log?.minutes != null ? String(log.minutes) : "");
  const [mood, setMood] = useState<Mood | undefined>(log?.mood);
  const [note, setNote] = useState(log?.note ?? "");
  const save = () => {
    const p: Partial<HabitLog> = { home: "done", mood, note: note.trim() || undefined, minutes: undefined, cat: undefined };
    if (dur === "custom" && custom !== "") p.minutes = Math.max(0, Math.min(600, Math.round(+custom)));
    else if (dur !== "none" && dur !== "custom") p.cat = dur as DurationCat;
    onSave(p);
  };
  return (
    <Modal title="Uloženo ✓ Chceš něco doplnit?" onClose={onClose}>
      <div className="stack">
        <p className="muted small">Nemusíš. Trénink je už zapsaný.</p>
        <div className="chips">{DURATIONS.map((d) => <button key={d.id} className={`chip${dur === d.id ? " on" : ""}`} onClick={() => setDur(d.id)}>{d.label}</button>)}</div>
        {dur === "custom" && <label className="field"><span>Kolik minut?</span><input inputMode="numeric" value={custom} onChange={(e) => setCustom(e.target.value.replace(/\D/g, ""))} /></label>}
        <div className="chips">{MOODS.map((m) => <button key={m.id} className={`chip${mood === m.id ? " on" : ""}`} onClick={() => setMood(mood === m.id ? undefined : m.id)}>{m.icon} {m.label}</button>)}</div>
        <label className="field"><span>{w.notePrompt}</span><input maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        <div className="row-tight"><button className="btn primary" onClick={save}>Uložit</button><button className="btn" onClick={onClose}>Hotovo</button></div>
      </div>
    </Modal>
  );
}

function FixDialog({ habit: h, date, log, onPick, onClose }: { habit: Habit; date: string; log?: HabitLog; onPick: (p: Partial<HabitLog> | null) => void; onClose: () => void }) {
  const w = words(h);
  const plan = planOf(h, date);
  return (
    <Modal title={`Opravit ${date.split("-").reverse().slice(0, 2).join(". ")}.`} onClose={onClose}>
      <div className="stack">
        <button className="btn" onClick={() => onPick({ home: "done" })}>✅ {w.done.replace("Dnes ", "")}</button>
        <button className="btn" onClick={() => onPick({ home: "not", minutes: undefined, cat: undefined, mood: undefined })}>🌙 {w.notState.replace("Dnes ", "")}</button>
        {plan === "club" && <button className="btn" onClick={() => onPick({ club: "attended" })}>🎵 {w.clubAttended}</button>}
        {plan === "club" && <button className="btn" onClick={() => onPick({ club: "cancelled" })}>{w.clubCancelled}</button>}
        {log && <button className="btn ghost" onClick={() => onPick(null)}>Smazat záznam</button>}
      </div>
    </Modal>
  );
}

export const timerKey = (s: string, h: string) => `sk.timer.${s}.${h}`;
interface TimerState { total: number; startedAt: number | null; elapsed: number; sound: boolean }

/** Timer that survives background tabs and reloads: it stores the start time, not a countdown. */
function TimerDialog({ habit: h, studentId, onSave, onClose }: { habit: Habit; studentId: string; onSave: (minutes: number) => void; onClose: () => void }) {
  const key = timerKey(studentId, h.id);
  const [t, setT] = useState<TimerState | null>(() => { try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as TimerState) : null; } catch { return null; } });
  const [custom, setCustom] = useState("");
  const [, tick] = useState(0);
  const chimed = useRef(false);
  const persist = (n: TimerState | null) => { setT(n); try { if (n) localStorage.setItem(key, JSON.stringify(n)); else localStorage.removeItem(key); } catch { /* ignore */ } };
  useEffect(() => { const id = setInterval(() => tick((x) => x + 1), 500); return () => clearInterval(id); }, []);
  const elapsed = t ? t.elapsed + (t.startedAt ? Date.now() - t.startedAt : 0) : 0;
  const left = t ? Math.max(0, t.total - elapsed) : 0;
  const finished = !!t && left === 0;
  useEffect(() => {
    if (finished && t?.sound && !chimed.current) { chimed.current = true; chime(); }
  }, [finished, t?.sound]);
  const start = (min: number) => persist({ total: min * 60_000, startedAt: Date.now(), elapsed: 0, sound: t?.sound ?? true });
  const mins = Math.max(1, Math.round(Math.min(elapsed, t?.total ?? elapsed) / 60_000));
  const mm = Math.floor(left / 60_000), ss = Math.floor((left % 60_000) / 1000);
  const pct = t ? 1 - left / t.total : 0;
  return (
    <Modal title={`${h.icon} Časovač`} onClose={onClose}>
      {!t ? (
        <div className="stack">
          <div className="chips">{[5, 10, 15].map((m) => <button key={m} className="chip num" onClick={() => start(m)}>{m} min</button>)}</div>
          <div className="row-tight"><input inputMode="numeric" placeholder="vlastní (min)" value={custom} onChange={(e) => setCustom(e.target.value.replace(/\D/g, ""))} aria-label="Vlastní délka v minutách" /><button className="btn" disabled={!custom || +custom < 1} onClick={() => start(Math.min(180, +custom))}>Spustit</button></div>
          <p className="muted small">Časovač je dobrovolný. Trénink můžeš zapsat i bez něj.</p>
        </div>
      ) : (
        <div className="stack timer-box">
          <div className="timer-ring" style={{ background: `conic-gradient(var(--accent) ${pct * 360}deg, var(--surface-2) 0)` }}>
            <span className="timer-time" aria-live="off">{finished ? "Hotovo!" : `${mm}:${String(ss).padStart(2, "0")}`}</span>
          </div>
          {!finished && (
            <div className="row-tight centered">
              {t.startedAt ? <button className="btn" onClick={() => persist({ ...t, elapsed: elapsed, startedAt: null })}>⏸ Pozastavit</button> : <button className="btn primary" onClick={() => persist({ ...t, startedAt: Date.now() })}>▶ Pokračovat</button>}
              <button className="btn ghost" onClick={() => { persist(null); onSave(mins); }}>Ukončit a uložit ({mins} min)</button>
            </div>
          )}
          {finished && <button className="btn primary big" onClick={() => { persist(null); onSave(Math.round(t.total / 60_000)); }}>Uložit trénink ({Math.round(t.total / 60_000)} min)</button>}
          <label className="check-row small"><input type="checkbox" checked={t.sound} onChange={(e) => persist({ ...t, sound: e.target.checked })} /> Jemné zazvonění na konci</label>
          <button className="link-btn small" onClick={() => persist(null)}>Zrušit časovač</button>
        </div>
      )}
    </Modal>
  );
}

function chime() {
  try {
    const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    [523.25, 659.25, 783.99].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f; o.type = "sine";
      g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.25);
      g.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + i * 0.25 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.25 + 0.6);
      o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + i * 0.25); o.stop(ctx.currentTime + i * 0.25 + 0.7);
    });
  } catch { /* no audio */ }
}
