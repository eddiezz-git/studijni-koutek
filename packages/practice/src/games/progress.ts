// Game statistics, personal records and one-time badges (ADR-028, etapa 5).
// One small document per child; badges are only ever added (no duplicates).
// No new currency: stars and the forest stay as they are.
import type { LearningProfileId } from "./profile.js";
import { subjectKey } from "./profile.js";

export interface GameStats {
  games: Record<string, { plays: number; first: number; answers: number; /** Games with at least 80 % right on the first try. */ good?: number }>;
  subjects: Record<string, { first: number; answers: number }>;
  /** Skills that reached level 4 in games, with their subject. */
  mastered: Record<string, string>;
  /** Badge id → day it was earned. */
  badges: Record<string, string>;
  /** Best share right on the first try per game (0–100), for personal records. */
  best: Record<string, number>;
  updatedAt?: string;
}

export const emptyStats = (): GameStats => ({ games: {}, subjects: {}, mastered: {}, badges: {}, best: {} });

export interface BadgeDef {
  id: string;
  icon: string;
  name: string;
  /** Exact condition, shown to the child. */
  text: string;
  profiles: LearningProfileId[];
  /** Earned when true; "math" badges come from Matematická rozcvička. */
  test?: (s: GameStats) => boolean;
  mathBadge?: string;
}

const firstIn = (s: GameStats, ids: string[]) => ids.reduce((n, id) => n + (s.games[id]?.first ?? 0), 0);
const playsIn = (s: GameStats, ids: string[]) => ids.reduce((n, id) => n + (s.games[id]?.plays ?? 0), 0);
const subjFirst = (s: GameStats, subs: string[]) => subs.reduce((n, k) => n + (s.subjects[k]?.first ?? 0), 0);

export const GAME_BADGES: BadgeDef[] = [
  { id: "maly-objevitel", icon: "🧭", name: "Malý objevitel", text: "Zahraj si 5 různých her.", profiles: ["objevitel"], test: (s) => Object.values(s.games).filter((g) => g.plays > 0).length >= 5 },
  { id: "kamarad-zviratek", icon: "🐾", name: "Kamarád zvířátek", text: "Dohraj 5× Pexeso, Spoj dvojice nebo Poznej podle obrázku.", profiles: ["objevitel"], test: (s) => playsIn(s, ["pexeso-obrazky", "dvojice", "obrazky"]) >= 5 },
  { id: "mistr-pismenek", icon: "🔤", name: "Mistr písmenek", text: "Vyřeš 20 úloh s písmenky a slabikami napoprvé.", profiles: ["objevitel"], test: (s) => firstIn(s, ["pismena", "doplnit-pismeno", "slabiky"]) >= 20 },
  { id: "sikovny-posluchac", icon: "👂", name: "Šikovný posluchač", text: "Poznej 15 slov podle poslechu napoprvé.", profiles: ["objevitel", "badatel"], test: (s) => firstIn(s, ["poslech"]) >= 15 },
  { id: "prvni-poctar-hry", icon: "🔢", name: "První počtář", text: "Vyřeš 20 příkladů v Počítej a Počítání do 20 napoprvé.", profiles: ["objevitel"], test: (s) => firstIn(s, ["pocitani-obrazku", "scitani-20"]) >= 20 },
  { id: "lesni-badatelka", icon: "🌲", name: "Lesní badatelka", text: "Odpověz napoprvé správně na 30 úloh z přírodovědy nebo prvouky.", profiles: ["badatel", "student"], test: (s) => subjFirst(s, ["prirodoveda", "prvouka"]) >= 30 },
  { id: "matematicky-detektiv", icon: "🕵️", name: "Matematický detektiv", text: "Vyřeš napoprvé 10 detektivních úloh nebo hledání chyb.", profiles: ["badatel", "student"], test: (s) => firstIn(s, ["detektiv", "hledej-chybu"]) >= 10 },
  { id: "mistryne-nasobilky", icon: "🏅", name: "Mistryně násobilky", text: "Zvládni celou malou násobilku v Matematické rozcvičce.", profiles: ["badatel", "student"], mathBadge: "mistr-male-nasobilky" },
  { id: "znalkyne-prirody", icon: "🦉", name: "Znalkyně přírody", text: "Zvládni 3 dovednosti z přírodovědy nebo prvouky.", profiles: ["badatel", "student"], test: (s) => Object.values(s.mastered).filter((sub) => sub === "prirodoveda" || sub === "prvouka").length >= 3 },
  { id: "jazykova-pruzkumnice", icon: "🗺️", name: "Jazyková průzkumnice", text: "Odpověz napoprvé správně na 40 úloh z angličtiny.", profiles: ["badatel", "student"], test: (s) => subjFirst(s, ["anglictina"]) >= 40 },
  { id: "mistryne-souvislosti", icon: "🧩", name: "Mistryně souvislostí", text: "Dohraj 5× Spojování souvislostí nebo Třídění s aspoň 80 % napoprvé.", profiles: ["badatel", "student"], test: (s) => (s.games["souvislosti"]?.good ?? 0) + (s.games["trideni"]?.good ?? 0) >= 5 },
];

export interface GameOutcome {
  gameId: string;
  subject: string;
  answers: { first: boolean }[];
  /** Skills that reached level 4 now. */
  mastered: { skillId: string; subject: string }[];
  profile: LearningProfileId;
  today: string;
}

/** Add one finished game. Returns new badges and a new personal record (older child). */
export function applyGame(prev: GameStats, o: GameOutcome): { stats: GameStats; newBadges: BadgeDef[]; record: { before: number; now: number } | null } {
  const s: GameStats = JSON.parse(JSON.stringify(prev));
  const first = o.answers.filter((a) => a.first).length;
  const g = (s.games[o.gameId] ??= { plays: 0, first: 0, answers: 0 });
  g.plays++;
  g.first += first;
  g.answers += o.answers.length;
  if (o.answers.length >= 3 && first / o.answers.length >= 0.8) g.good = (g.good ?? 0) + 1;
  const sub = (s.subjects[subjectKey(o.subject)] ??= { first: 0, answers: 0 });
  sub.first += first;
  sub.answers += o.answers.length;
  for (const m of o.mastered) s.mastered[m.skillId] = subjectKey(m.subject);
  let record: { before: number; now: number } | null = null;
  if (o.answers.length >= 5) {
    const pct = Math.round((first / o.answers.length) * 100);
    const before = s.best[o.gameId];
    if (before === undefined || pct > before) {
      if (before !== undefined && o.profile !== "objevitel") record = { before, now: pct };
      s.best[o.gameId] = pct;
    }
  }
  const newBadges = GAME_BADGES.filter((b) => b.profiles.includes(o.profile) && b.test && !s.badges[b.id] && b.test(s));
  for (const b of newBadges) s.badges[b.id] = o.today;
  s.updatedAt = new Date().toISOString();
  return { stats: s, newBadges, record };
}

/** Text of a game in the daily challenge, by profile (short and playful for a beginning reader). */
export function gameChallengeText(o: { profile: LearningProfileId; guide: string; gameTitle: string; topicTitle: string; subject: string; examInDays: number | null; count: number }): string {
  if (o.profile === "objevitel") {
    const who = o.guide === "🐰" ? "zajíčkovi" : o.guide === "🦊" ? "lišce" : "kamarádovi";
    return `Pomůžeš ${who}? ${o.gameTitle}: ${o.topicTitle}.`;
  }
  if (o.examInDays !== null && o.examInDays >= 0 && o.examInDays <= 7) {
    const when = o.examInDays === 0 ? "Dnes tě čeká" : o.examInDays === 1 ? "Zítra tě čeká" : `Za ${o.examInDays} ${o.examInDays <= 4 ? "dny" : "dní"} tě čeká`;
    return `${when} písemka z učiva „${o.topicTitle}“. Zkus hru ${o.gameTitle}.`;
  }
  return `Zkus hru ${o.gameTitle} z učiva „${o.topicTitle}“.`;
}
