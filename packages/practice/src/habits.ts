// Moje návyky (ADR-024): regular activities outside school (piano, reading, sport…).
// Pure logic: plan of a day, week view, progress, statistics, music-note milestones.
import { addDays, daysBetween } from "./adapt.js";

/** What a weekday is planned as. */
export type DayKind = "home" | "club" | "free";
/** Monday = 1 … Sunday = 7. */
export type WeekSchedule = Record<"1" | "2" | "3" | "4" | "5" | "6" | "7", DayKind>;
export type ExceptionKind = "excused" | "vacation" | "sick" | "free" | "no-club" | "home";

export interface HabitDoc {
  studentId: string;
  title: string;
  icon: string;
  minMinutes: number;
  maxMinutes: number;
  /** Schedule valid from a date; the newest entry with from ≤ day applies (history is kept). */
  schedules: { from: string; days: WeekSchedule }[];
  startDate: string;
  status: "active" | "paused" | "archived";
  gamification: boolean;
  /** Per-day exceptions set by the parent. */
  exceptions: Record<string, ExceptionKind>;
  /** Child-facing wording (default neutral; e.g. "Dnes jsem hrála" for a girl). */
  words?: { card?: string; done?: string; notDone?: string; notState?: string; notePrompt?: string; club?: string; clubAttended?: string; clubCancelled?: string; extra?: string; clubToday?: string };
  /** Name of the long-term reward, e.g. "Malá pianistka". */
  topTitle?: string;
  /** Theme of the music milestones (default piano). */
  instrument?: "piano" | "ukulele";
  createdAt?: string;
}

export type DurationCat = "lt5" | "5" | "10" | "15" | "20+";
export type Mood = "great" | "good" | "ok" | "hard";

/** Record of one child, one activity, one day: id `${habitId}_${date}`. */
export interface HabitLog {
  habitId: string;
  date: string;
  /** Home practice: done, or explicitly not done. Missing = no record. */
  home?: "done" | "not";
  /** Club day: attended or did not take place. Never set automatically. */
  club?: "attended" | "cancelled";
  /** Exact minutes when the child typed them or used the timer. */
  minutes?: number;
  /** Approximate category when chosen from buttons. */
  cat?: DurationCat;
  mood?: Mood;
  note?: string;
  by: "child" | "parent";
  updatedAt: string;
}

/** Today's date in Europe/Prague (the family's day, not the device zone). */
export function pragueDate(d = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
/** Monday = 1 … Sunday = 7 for a YYYY-MM-DD date. */
export function weekday(date: string): number {
  const w = new Date(`${date}T12:00:00Z`).getUTCDay();
  return w === 0 ? 7 : w;
}
export const mondayOf = (date: string) => addDays(date, 1 - weekday(date));

export function scheduleOn(h: HabitDoc, date: string): WeekSchedule {
  const s = [...h.schedules].sort((a, b) => a.from.localeCompare(b.from)).filter((x) => x.from <= date).pop() ?? h.schedules[0]!;
  return s.days;
}

export type DayPlan = "before" | "home" | "club" | "free" | "excused";

/** What the day is planned as, after the start date, schedule history and exceptions. */
export function planOf(h: HabitDoc, date: string): DayPlan {
  if (date < h.startDate) return "before";
  const ex = h.exceptions[date];
  if (ex === "excused" || ex === "vacation" || ex === "sick") return "excused";
  if (ex === "free") return "free";
  if (ex === "home") return "home";
  const k = scheduleOn(h, date)[String(weekday(date)) as keyof WeekSchedule];
  if (ex === "no-club" && k === "club") return "free";
  return k;
}

export type DayState =
  | "done" | "club-day" | "club-attended" | "pending" | "not" | "excused" | "free" | "future" | "before" | "missed-unrecorded";

/** State of one day for the week strip. Days without a record stay neutral (no automatic "missed"). */
export function dayState(h: HabitDoc, log: HabitLog | undefined, date: string, today: string): DayState {
  const plan = planOf(h, date);
  if (log?.home === "done") return "done";
  if (plan === "before") return "before";
  if (log?.club === "attended") return "club-attended";
  if (log?.home === "not") return "not";
  if (plan === "excused") return "excused";
  if (date > today) return plan === "club" ? "club-day" : plan === "free" ? "free" : "future";
  if (plan === "club") return "club-day";
  if (plan === "free") return "free";
  return date === today ? "pending" : "missed-unrecorded";
}

export const STATE_ICON: Record<DayState, string> = {
  done: "✅", "club-day": "🎹", "club-attended": "🎵", pending: "⬜", not: "🌙", excused: "🌴", free: "·", future: "◻️", before: " ", "missed-unrecorded": "⬜",
};

export interface WeekDay { date: string; state: DayState; plan: DayPlan; log?: HabitLog }

export function weekView(h: HabitDoc, logs: Map<string, HabitLog>, today: string): WeekDay[] {
  const mon = mondayOf(today);
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(mon, i);
    const log = logs.get(date);
    return { date, state: dayState(h, log, date, today), plan: planOf(h, date), log };
  });
}

/** Weekly progress: planned home days of the whole week (after start, without excused/club/free) and done ones. */
export function weekProgress(h: HabitDoc, logs: Map<string, HabitLog>, today: string): { done: number; planned: number; praise: string | null } {
  const days = weekView(h, logs, today);
  const planned = days.filter((d) => d.plan === "home").length;
  const done = days.filter((d) => d.plan === "home" && d.log?.home === "done").length;
  const extra = days.filter((d) => d.plan !== "home" && d.log?.home === "done").length;
  const total = Math.min(planned, done + extra);
  const praise = planned === 0 ? null : total >= planned ? "Hudební týden na jedničku." : total >= Math.max(planned - 1, 1) && planned >= 5 ? "Skvělá pravidelnost." : total >= Math.ceil(planned / 2) ? "Pěkně rozehraný týden." : null;
  return { done: total, planned, praise };
}

export const DURATION_MIN: Record<DurationCat, number> = { lt5: 3, "5": 5, "10": 10, "15": 15, "20+": 20 };

/** Reached the recommended length? Exact minutes, else the category; unknown length = activity only. */
export function reachedGoal(h: HabitDoc, log: HabitLog): boolean | null {
  const m = log.minutes ?? (log.cat ? DURATION_MIN[log.cat] : null);
  if (m == null) return null;
  return m >= h.minMinutes;
}

export interface HabitStats {
  plannedHome: number;
  doneHome: number;
  extraHome: number;
  clubsAttended: number;
  clubsCancelled: number;
  /** Done ÷ planned past home days (excused, future, club days excluded). */
  regularity: number | null;
  exactMinutes: number;
  exactCount: number;
  approxMinutes: number;
  approxCount: number;
  averageExact: number | null;
  moods: Partial<Record<Mood, number>>;
  notes: { date: string; note: string }[];
  weeks: { monday: string; planned: number; done: number }[];
}

/** Statistics over [from, to] (inclusive), only past and today count as planned. */
export function habitStats(h: HabitDoc, logs: HabitLog[], from: string, to: string, today: string): HabitStats {
  const byDate = new Map(logs.map((l) => [l.date, l]));
  let plannedHome = 0, doneHome = 0, extraHome = 0, clubsAttended = 0, clubsCancelled = 0;
  let exactMinutes = 0, exactCount = 0, approxMinutes = 0, approxCount = 0;
  const moods: Partial<Record<Mood, number>> = {};
  const notes: { date: string; note: string }[] = [];
  const weeks = new Map<string, { monday: string; planned: number; done: number }>();
  const end = to < today ? to : today;
  for (let d = from; d <= end; d = addDays(d, 1)) {
    const plan = planOf(h, d);
    const log = byDate.get(d);
    const wk = weeks.get(mondayOf(d)) ?? { monday: mondayOf(d), planned: 0, done: 0 };
    if (plan === "home") { plannedHome++; wk.planned++; if (log?.home === "done") { doneHome++; wk.done++; } }
    else if (log?.home === "done" && plan !== "before") extraHome++;
    if (log?.club === "attended") clubsAttended++;
    if (log?.club === "cancelled") clubsCancelled++;
    if (log?.home === "done") {
      if (log.minutes != null) { exactMinutes += log.minutes; exactCount++; }
      else if (log.cat) { approxMinutes += DURATION_MIN[log.cat]; approxCount++; }
      if (log.mood) moods[log.mood] = (moods[log.mood] ?? 0) + 1;
      if (log.note) notes.push({ date: d, note: log.note });
    }
    if (plan !== "before") weeks.set(wk.monday, wk);
  }
  return {
    plannedHome, doneHome, extraHome, clubsAttended, clubsCancelled,
    regularity: plannedHome ? doneHome / plannedHome : null,
    exactMinutes, exactCount, approxMinutes, approxCount,
    averageExact: exactCount ? Math.round(exactMinutes / exactCount) : null,
    moods, notes: notes.reverse(), weeks: [...weeks.values()],
  };
}

/** Music-note milestones; add entries to extend. */
export const MUSIC_MILESTONES = [
  { id: "prvni-noticka", at: 1, icon: "🎵", name: "První notička" },
  { id: "hudebni-seminko", at: 5, icon: "🌱", name: "Hudební semínko" },
  { id: "zpivajici-ptacek", at: 10, icon: "🐦", name: "Zpívající ptáček" },
  { id: "notova-osnova", at: 20, icon: "🎼", name: "Notová osnova" },
  { id: "hudebni-strom", at: 30, icon: "🌳", name: "Hudební strom" },
  { id: "klavir-na-myti", at: 50, icon: "🎹", name: "Klavír na lesní mýtině" },
  { id: "top", at: 100, icon: "🌟", name: "Malá pianistka" },
] as const;

export interface Milestone { id: string; at: number; icon: string; name: string }

/** Ukulele milestones (ADR-031): same counts as the piano, own pictures and names. */
export const UKULELE_MILESTONES: readonly Milestone[] = [
  { id: "uk-prvni-akord", at: 1, icon: "🎵", name: "První akord" },
  { id: "uk-hudebni-seminko", at: 5, icon: "🌱", name: "Hudební semínko" },
  { id: "uk-struny-ve-vetru", at: 10, icon: "🎶", name: "Struny ve větru" },
  { id: "uk-pisnicka", at: 20, icon: "🎤", name: "Moje první písnička" },
  { id: "uk-hudebni-strom", at: 30, icon: "🌳", name: "Hudební strom" },
  { id: "uk-taborak", at: 50, icon: "🔥", name: "Ukulele u táboráku" },
  { id: "top", at: 100, icon: "🌟", name: "Malá ukulelistka" },
];

/** Milestones of a habit by its instrument. */
export const milestonesOf = (h: Pick<HabitDoc, "instrument">): readonly Milestone[] => (h.instrument === "ukulele" ? UKULELE_MILESTONES : MUSIC_MILESTONES);

/** One note per calendar day with a recorded home practice (the log id makes it unique). */
export const notesOf = (logs: HabitLog[]) => logs.filter((l) => l.home === "done").length;

export function milestoneName(m: Milestone, h: HabitDoc): string {
  return m.id === "top" && h.topTitle ? h.topTitle : m.name;
}

/** Next milestone and how many practices are missing. */
export function nextMilestone(count: number, list: readonly Milestone[] = MUSIC_MILESTONES): { m: Milestone; left: number } | null {
  const m = list.find((x) => x.at > count);
  return m ? { m, left: m.at - count } : null;
}

/** Milestones reached by the count and not yet stored as unlocked (kept even if a record is corrected later). */
export function newlyUnlocked(count: number, unlocked: Record<string, string>, list: readonly Milestone[] = MUSIC_MILESTONES): string[] {
  return list.filter((m) => count >= m.at && !unlocked[m.id]).map((m) => m.id);
}

/** Default piano habit for a child (ADR-024): home practice daily, club on Wednesday. */
export function pianoPreset(studentId: string, startDate: string, feminine: boolean): HabitDoc {
  const days: WeekSchedule = { "1": "home", "2": "home", "3": "club", "4": "home", "5": "home", "6": "home", "7": "home" };
  return {
    studentId, title: "Klavír", icon: "🎹", minMinutes: 5, maxMinutes: 10,
    schedules: [{ from: startDate, days }], startDate, status: "active", gamification: true, exceptions: {},
    words: feminine
      ? { card: "Můj klavír", done: "Dnes jsem hrála", notDone: "Dnes jsem nehrála", notState: "Dnes jsem necvičila", notePrompt: "Co jsem dnes hrála?", clubAttended: "Byla jsem na klavíru", clubCancelled: "Kroužek dnes nebyl", extra: "Chci si ještě zahrát doma", clubToday: "Dnes máš klavír v hudebce! Dnes už doma cvičit nemusíš." }
      : { card: "Můj klavír", done: "Dnes jsem hrál", notDone: "Dnes jsem nehrál", notState: "Dnes jsem necvičil", notePrompt: "Co jsem dnes hrál?", clubAttended: "Byl jsem na klavíru", clubCancelled: "Kroužek dnes nebyl", extra: "Chci si ještě zahrát doma", clubToday: "Dnes máš klavír v hudebce! Dnes už doma cvičit nemusíš." },
    topTitle: feminine ? "Malá pianistka" : "Malý pianista",
  };
}

/** Ukulele habit (ADR-031): home practice on Monday and Friday, no club, the same rewards as the piano. */
export function ukulelePreset(studentId: string, startDate: string, feminine: boolean): HabitDoc {
  const days: WeekSchedule = { "1": "home", "2": "free", "3": "free", "4": "free", "5": "home", "6": "free", "7": "free" };
  const g = feminine ? "a" : "";
  return {
    studentId, title: "Ukulele", icon: "🎸", minMinutes: 10, maxMinutes: 15, instrument: "ukulele",
    schedules: [{ from: startDate, days }], startDate, status: "active", gamification: true, exceptions: {},
    words: { card: "Moje ukulele", done: `Dnes jsem hrál${g}`, notDone: `Dnes jsem nehrál${g}`, notState: `Dnes jsem necvičil${g}`, notePrompt: `Co jsem dnes hrál${g}?`, extra: "Chci si zahrát i dnes" },
    topTitle: feminine ? "Malá ukulelistka" : "Malý ukulelista",
  };
}

export const DEFAULT_WORDS = { done: "Dnes hotovo", notDone: "Dnes ne", notState: "Dnes to nevyšlo", notePrompt: "Co jsem dnes dělal(a)?", clubAttended: "Kroužek proběhl", clubCancelled: "Kroužek dnes nebyl", extra: "Chci si to ještě udělat doma", clubToday: "Dnes máš kroužek. Doma už nic nemusíš." };
export const words = (h: HabitDoc) => ({ ...DEFAULT_WORDS, ...(h.words ?? {}) });

export { daysBetween };
