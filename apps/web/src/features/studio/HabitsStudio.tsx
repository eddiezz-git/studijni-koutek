// Rodičovské studio – Návyky a aktivity (ADR-024).
import { useEffect, useState } from "react";
import {
  STATE_ICON, addDays, dayState, habitStats, mondayOf, pianoPreset, planOf, ukulelePreset, pragueDate, scheduleOn,
  type ExceptionKind, type HabitDoc, type HabitLog, type WeekSchedule, type DayKind,
} from "@sk/practice";
import { clearLog, listChildHabits, listLogs, saveHabit, saveLog, type Habit } from "../../data/habits";
import { Modal } from "../../ui/Modal";
import { MOODS } from "../habits/HabitCard";
import { ChildTabs, useStudio } from "./Studio";

const DAYS = ["Po", "Út", "St", "Čt", "Pá", "So", "Ne"];
const KIND: Record<DayKind, string> = { home: "Domácí trénink", club: "Kroužek", free: "Volno" };
const EXC: Record<ExceptionKind, string> = { vacation: "Dovolená", sick: "Nemoc", excused: "Omluveno", free: "Volný den", "no-club": "Kroužek není", home: "Trénink navíc" };

export function HabitsStudio() {
  const { familyId, students, childId } = useStudio();
  const child = students.find((s) => s.id === childId) ?? students[0];
  const [habits, setHabits] = useState<Habit[] | null>(null);
  const [edit, setEdit] = useState<Habit | "new" | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => { if (child) { setHabits(null); listChildHabits(familyId, child.id).then(setHabits); } }, [familyId, child?.id, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!child) return <main className="page"><p className="muted">Zatím tu nejsou žádné děti.</p></main>;
  const reload = () => setTick((t) => t + 1);
  const addPiano = async () => {
    const h = pianoPreset(child.id, pragueDate(), true);
    await saveHabit(familyId, `klavir-${child.id}`, { ...h, createdAt: new Date().toISOString() });
    reload();
  };
  const addUkulele = async () => {
    const h = ukulelePreset(child.id, pragueDate(), true);
    await saveHabit(familyId, `ukulele-${child.id}`, { ...h, createdAt: new Date().toISOString() });
    reload();
  };

  return (
    <main className="page habits-studio">
      <h1>Návyky a aktivity</h1>
      <ChildTabs />
      {habits === null ? <p className="muted">Načítám…</p> : (
        <>
          {habits.length === 0 && <p className="empty-box">{child.displayName} zatím nemá žádnou aktivitu.</p>}
          {habits.map((h) => <HabitOverview key={h.id} habit={h} childId={child.id} onEdit={() => setEdit(h)} onChanged={reload} />)}
          <div className="row-tight wrap">
            <button className="btn primary" onClick={() => setEdit("new")}>+ Přidat aktivitu</button>
            {!habits.some((h) => h.title === "Klavír") && <button className="btn" onClick={() => void addPiano()}>🎹 Přidat klavír (5–10 min, středa kroužek)</button>}
            {!habits.some((h) => h.title === "Ukulele") && <button className="btn" onClick={() => void addUkulele()}>🎸 Přidat ukulele (10–15 min, pondělí a pátek)</button>}
          </div>
        </>
      )}
      {edit && <HabitEditor habit={edit === "new" ? null : edit} childId={child.id} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
    </main>
  );
}

function HabitOverview({ habit: h, childId, onEdit, onChanged }: { habit: Habit; childId: string; onEdit: () => void; onChanged: () => void }) {
  const { familyId } = useStudio();
  const [logs, setLogs] = useState<HabitLog[] | null>(null);
  const [month, setMonth] = useState(() => pragueDate().slice(0, 7));
  const [pick, setPick] = useState<string | null>(null);
  const today = pragueDate();
  useEffect(() => { listLogs(familyId, childId, h.id).then(setLogs); }, [familyId, childId, h.id]);
  if (!logs) return null;
  const byDate = new Map(logs.map((l) => [l.date, l]));
  const first = `${month}-01`;
  const [yy, mm] = month.split("-").map(Number);
  const last = addDays(new Date(Date.UTC(yy!, mm!, 1)).toISOString().slice(0, 10), -1);
  const monthStats = habitStats(h, logs, first < h.startDate ? h.startDate : first, last, today);
  const all = habitStats(h, logs, h.startDate, today, today);
  const grid: string[] = [];
  for (let d = mondayOf(first); d <= last || grid.length % 7; d = addDays(d, 1)) grid.push(d);
  const setDay = async (p: Partial<HabitLog> | null) => {
    if (!pick) return;
    if (p === null) await clearLog(familyId, childId, h.id, pick);
    else {
      const log = { ...(byDate.get(pick) ?? {}), ...p, habitId: h.id, date: pick, by: "parent" as const, updatedAt: new Date().toISOString() } as HabitLog;
      for (const k of Object.keys(log) as (keyof HabitLog)[]) if (log[k] === undefined) delete log[k];
      await saveLog(familyId, childId, log);
    }
    setPick(null);
    setLogs(await listLogs(familyId, childId, h.id));
  };
  const setException = async (kind: ExceptionKind | null) => {
    if (!pick) return;
    const exceptions = { ...h.exceptions };
    if (kind) exceptions[pick] = kind; else delete exceptions[pick];
    const { id, ...doc } = h;
    await saveHabit(familyId, id, { ...doc, exceptions });
    setPick(null); onChanged();
  };
  const pct = (x: number | null) => (x === null ? "—" : `${Math.round(x * 100)} %`);
  const monthName = new Date(`${month}-01T12:00:00Z`).toLocaleDateString("cs-CZ", { month: "long", year: "numeric", timeZone: "UTC" }).replace(/^./, (c) => c.toUpperCase());
  const shift = (n: number) => { const [y, m] = month.split("-").map(Number); const d = new Date(Date.UTC(y!, m! - 1 + n, 1)); setMonth(d.toISOString().slice(0, 7)); };

  return (
    <section className="card stack habit-overview">
      <div className="row-between wrap">
        <h2 className="section-title">{h.icon} {h.title} <span className="muted small">{h.status === "paused" ? "· pozastaveno" : h.status === "archived" ? "· archiv" : ""}</span></h2>
        <button className="btn small" onClick={onEdit}>Upravit</button>
      </div>
      <p className="muted small">Doporučeno {h.minMinutes}–{h.maxMinutes} min. Rozvrh: {DAYS.map((d, i) => `${d} ${KIND[scheduleOn(h, today)[String(i + 1) as keyof WeekSchedule]].toLowerCase()}`).join(", ")}. Od {h.startDate.split("-").reverse().join(". ")}.</p>

      <div className="km-summary">
        <div className="card">
          <h3>Od začátku</h3>
          <p className="small">Plánované domácí tréninky (proběhlé): <b>{all.plannedHome}</b><br />Potvrzené: <b>{all.doneHome}</b>{all.extraHome ? ` (+ ${all.extraHome} navíc)` : ""}<br />Pravidelnost: <b>{pct(all.regularity)}</b><br />Kroužky absolvované: <b>{all.clubsAttended}</b>{all.clubsCancelled ? `, zrušené ${all.clubsCancelled}` : ""}</p>
        </div>
        <div className="card">
          <h3>Čas</h3>
          <p className="small">Zadané minuty: <b>{all.exactMinutes} min</b> ({all.exactCount} tréninků{all.averageExact !== null ? `, průměr ${all.averageExact} min` : ""})<br />Orientačně z kategorií: <b>~{all.approxMinutes} min</b> ({all.approxCount} tréninků)</p>
          <div className="trend big">{all.weeks.slice(-8).map((w) => <span key={w.monday} className="trend-bar" title={`týden od ${w.monday}: ${w.done} z ${w.planned}`} style={{ height: w.planned ? `${Math.max(3, (w.done / w.planned) * 40)}px` : "2px" }} />)}</div>
          <p className="muted small">Sloupce: pravidelnost po týdnech.</p>
        </div>
        <div className="card">
          <h3>Sebehodnocení a poznámky</h3>
          <p className="small">{MOODS.map((m) => `${m.icon} ${all.moods[m.id] ?? 0}`).join("  ")}</p>
          {all.notes.length ? <ul className="plain small">{all.notes.slice(0, 5).map((n) => <li key={n.date}>{n.date.split("-").reverse().slice(0, 2).join(". ")}.: {n.note}</li>)}</ul> : <p className="muted small">Bez poznámek.</p>}
        </div>
      </div>

      <div className="row-between">
        <button className="btn small ghost" onClick={() => shift(-1)}>‹</button>
        <b>{monthName}</b>
        <button className="btn small ghost" onClick={() => shift(1)}>›</button>
      </div>
      <p className="muted small">Tento měsíc: {monthStats.doneHome} z {monthStats.plannedHome} plánovaných domácích tréninků ({pct(monthStats.regularity)}), kroužky {monthStats.clubsAttended}.</p>
      <div className="month-grid" role="grid">
        {DAYS.map((d) => <span key={d} className="month-head">{d}</span>)}
        {grid.map((d) => {
          const inMonth = d.slice(0, 7) === month;
          const st = dayState(h, byDate.get(d), d, today);
          const log = byDate.get(d);
          return (
            <button key={d} className={`month-day ${inMonth ? "" : "out"} ${d === today ? "today" : ""} s-${st}`} disabled={!inMonth || d > today} onClick={() => setPick(d)} title={`${d}${log?.minutes != null ? `, ${log.minutes} min` : log?.cat ? `, ~${log.cat} min` : ""}${log?.note ? `, ${log.note}` : ""}`}>
              <span className="md-num">{+d.slice(8)}</span><span aria-hidden="true">{STATE_ICON[st]}</span>
              {h.exceptions[d] && <span className="md-exc" title={EXC[h.exceptions[d]!]}>•</span>}
            </button>
          );
        })}
      </div>
      <p className="muted small">✅ splněno · 🎵 kroužek proběhl · 🎹 den kroužku · 🌙 necvičila · 🌴 omluveno · ⬜ bez záznamu. Kliknutím na den opravíš záznam nebo nastavíš výjimku.</p>

      {pick && (
        <Modal title={`${pick.split("-").reverse().join(". ")} (${planOf(h, pick) === "club" ? "kroužek" : planOf(h, pick) === "home" ? "domácí trénink" : planOf(h, pick) === "excused" ? "omluveno" : "volno"})`} onClose={() => setPick(null)}>
          <div className="stack">
            <h3>Záznam</h3>
            <div className="chips">
              <button className="chip" onClick={() => void setDay({ home: "done" })}>✅ Trénovala</button>
              <button className="chip" onClick={() => void setDay({ home: "not", minutes: undefined, cat: undefined })}>🌙 Necvičila</button>
              <button className="chip" onClick={() => void setDay({ club: "attended" })}>🎵 Kroužek proběhl</button>
              <button className="chip" onClick={() => void setDay({ club: "cancelled" })}>Kroužek nebyl</button>
              {byDate.get(pick) && <button className="chip" onClick={() => void setDay(null)}>Smazat záznam</button>}
            </div>
            <h3>Výjimka v plánu</h3>
            <div className="chips">
              {(Object.keys(EXC) as ExceptionKind[]).map((k) => <button key={k} className={`chip${h.exceptions[pick] === k ? " on" : ""}`} onClick={() => void setException(k)}>{EXC[k]}</button>)}
              {h.exceptions[pick] && <button className="chip" onClick={() => void setException(null)}>Zrušit výjimku</button>}
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}

function HabitEditor({ habit, childId, onClose, onSaved }: { habit: Habit | null; childId: string; onClose: () => void; onSaved: () => void }) {
  const { familyId } = useStudio();
  const today = pragueDate();
  const base: HabitDoc = habit ?? { studentId: childId, title: "", icon: "⭐", minMinutes: 10, maxMinutes: 15, schedules: [{ from: today, days: { "1": "home", "2": "home", "3": "home", "4": "home", "5": "home", "6": "free", "7": "free" } }], startDate: today, status: "active", gamification: true, exceptions: {} };
  const [title, setTitle] = useState(base.title);
  const [icon, setIcon] = useState(base.icon);
  const [minM, setMinM] = useState(base.minMinutes);
  const [maxM, setMaxM] = useState(base.maxMinutes);
  const [days, setDays] = useState<WeekSchedule>(scheduleOn(base, today));
  const [start, setStart] = useState(base.startDate);
  const [status, setStatus] = useState(base.status);
  const [gam, setGam] = useState(base.gamification);
  const [form, setForm] = useState<"f" | "m" | "n">(base.words?.done?.endsWith("hrála") || base.words?.done?.endsWith("la") ? "f" : base.words?.done ? "m" : "n");
  const [rangeFrom, setRangeFrom] = useState("");
  const [rangeTo, setRangeTo] = useState("");
  const [rangeKind, setRangeKind] = useState<ExceptionKind>("vacation");
  const [exceptions, setExceptions] = useState(base.exceptions);
  const save = async () => {
    const same = JSON.stringify(scheduleOn(base, today)) === JSON.stringify(days);
    // A changed schedule applies from today; earlier days keep the old one (history is not rewritten).
    const schedules = same ? base.schedules : [...base.schedules.filter((s) => s.from < today), { from: habit ? today : start, days }];
    const g = /klavír|ukulele/i.test(title) ? "hrál" : "cvičil";
    const words = form === "n" ? undefined : {
      ...(base.words ?? {}),
      done: `Dnes jsem ${g}${form === "f" ? "a" : ""}`, notDone: `Dnes jsem ne${g}${form === "f" ? "a" : ""}`, notState: `Dnes jsem necvičil${form === "f" ? "a" : ""}`,
      notePrompt: `Co jsem dnes ${g}${form === "f" ? "a" : ""}?`, clubAttended: `${form === "f" ? "Byla" : "Byl"} jsem na kroužku`,
      ...(title === "Klavír" ? { card: "Můj klavír", clubAttended: `${form === "f" ? "Byla" : "Byl"} jsem na klavíru`, clubToday: "Dnes máš klavír v hudebce! Dnes už doma cvičit nemusíš." } : {}),
    };
    const doc: HabitDoc = { ...base, title: title.trim() || "Aktivita", icon, minMinutes: minM, maxMinutes: Math.max(minM, maxM), schedules, startDate: start, status, gamification: gam, exceptions, ...(words ? { words } : {}) };
    if (!words) delete doc.words;
    const id = habit?.id ?? `${(title.trim() || "aktivita").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${childId}`;
    await saveHabit(familyId, id, doc);
    onSaved();
  };
  const addRange = () => {
    if (!rangeFrom) return;
    const ex = { ...exceptions };
    for (let d = rangeFrom; d <= (rangeTo || rangeFrom); d = addDays(d, 1)) ex[d] = rangeKind;
    setExceptions(ex);
  };
  return (
    <Modal title={habit ? `Upravit: ${habit.title}` : "Nová aktivita"} onClose={onClose}>
      <div className="stack">
        <div className="row-tight wrap">
          <label className="field"><span>Ikona</span><input value={icon} maxLength={4} onChange={(e) => setIcon(e.target.value)} style={{ width: 70 }} /></label>
          <label className="field" style={{ flex: 1 }}><span>Název</span><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Čtení, Florbal, Angličtina…" /></label>
        </div>
        <div className="row-tight wrap">
          <label className="field"><span>Doporučeno od (min)</span><input type="number" min={1} max={180} value={minM} onChange={(e) => setMinM(+e.target.value)} /></label>
          <label className="field"><span>do (min)</span><input type="number" min={1} max={240} value={maxM} onChange={(e) => setMaxM(+e.target.value)} /></label>
          <label className="field"><span>Datum zahájení</span><input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></label>
        </div>
        <div className="schedule-grid">
          {DAYS.map((d, i) => (
            <label key={d} className="field"><span>{d}</span>
              <select value={days[String(i + 1) as keyof WeekSchedule]} onChange={(e) => setDays({ ...days, [String(i + 1)]: e.target.value as DayKind })}>
                {(Object.keys(KIND) as DayKind[]).map((k) => <option key={k} value={k}>{KIND[k]}</option>)}
              </select>
            </label>
          ))}
        </div>
        {habit && <p className="muted small">Změna rozvrhu platí od dneška, minulé dny zůstanou podle původního rozvrhu.</p>}
        <div className="row-tight wrap">
          <label className="field"><span>Oslovení dítěte</span>
            <select value={form} onChange={(e) => setForm(e.target.value as "f" | "m" | "n")}><option value="f">holka (hrála)</option><option value="m">kluk (hrál)</option><option value="n">neutrálně</option></select>
          </label>
          <label className="field"><span>Stav</span>
            <select value={status} onChange={(e) => setStatus(e.target.value as HabitDoc["status"])}><option value="active">aktivní</option><option value="paused">pozastaveno</option><option value="archived">archivováno</option></select>
          </label>
          <label className="check-row"><input type="checkbox" checked={gam} onChange={(e) => setGam(e.target.checked)} /> Notičky a odměny</label>
        </div>
        <h3>Dovolená, nemoc a výjimky</h3>
        <div className="row-tight wrap">
          <input type="date" value={rangeFrom} onChange={(e) => setRangeFrom(e.target.value)} aria-label="Od" />
          <input type="date" value={rangeTo} onChange={(e) => setRangeTo(e.target.value)} aria-label="Do" />
          <select value={rangeKind} onChange={(e) => setRangeKind(e.target.value as ExceptionKind)} aria-label="Druh výjimky">{(Object.keys(EXC) as ExceptionKind[]).map((k) => <option key={k} value={k}>{EXC[k]}</option>)}</select>
          <button className="btn small" onClick={addRange}>Přidat</button>
        </div>
        {Object.keys(exceptions).length > 0 && (
          <ul className="plain small">{Object.entries(exceptions).sort().map(([d, k]) => <li key={d}>{d.split("-").reverse().join(". ")} – {EXC[k]} <button className="link-btn small" onClick={() => { const e = { ...exceptions }; delete e[d]; setExceptions(e); }}>odebrat</button></li>)}</ul>
        )}
        <div className="row-tight"><button className="btn primary" onClick={() => void save()}>Uložit</button><button className="btn" onClick={onClose}>Zrušit</button></div>
      </div>
    </Modal>
  );
}
