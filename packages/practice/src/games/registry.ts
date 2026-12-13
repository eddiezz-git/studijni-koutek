// Central registry of games (ADR-028) and the availability check used by the
// child's menu, a direct link, the daily challenge and the parent's preview.
import { type EffectiveLearning, type LearningProfileId, subjectKey } from "./profile.js";
import type { Material } from "./material.js";
import { taskAmount as A } from "./tasks.js";

/** Default availability in a profile: yes, no (hidden), optional (parent or subject level). */
export type Default = "yes" | "no" | "opt";

export type Evidence = "strong" | "medium" | "weak" | "practice";

export interface GameDef {
  id: string;
  title: string;
  /** Title for a beginning reader (shorter). */
  kidTitle?: string;
  desc: string;
  icon: string;
  minGrade: number;
  maxGrade: number;
  defaults: Record<LearningProfileId, Default>;
  /** Suits younger children: an optional game opens for an older child with a basic subject level. */
  tier: "younger" | "older";
  /** Subject codes; empty = any subject. */
  subjects: string[];
  /** Reading needed: 0 pictures and sound, 1 single words, 2 sentences. */
  reading: 0 | 1 | 2;
  /** Kind of data the game is built from (for the parent's info). */
  needs: string;
  /** Number of usable tasks or pairs in the material. */
  amount: (m: Material, grade: number) => number;
  minAmount: number;
  levels: number[];
  minutes: string;
  /** Sound: none, optional, required. */
  audio: "none" | "optional" | "required";
  images: boolean;
  scoring: "auto" | "self";
  evidence: Evidence;
  /** The game component exists in this version. */
  ready: boolean;
  /** Opens another part of the app instead of a game (Matematická rozcvička). */
  link?: "math";
}

const ALL: GameDef["defaults"] = { objevitel: "yes", badatel: "yes", student: "yes" };
const YOUNG: GameDef["defaults"] = { objevitel: "yes", badatel: "no", student: "no" };
const YOUNG_OPT: GameDef["defaults"] = { objevitel: "yes", badatel: "opt", student: "no" };
const OLDER: GameDef["defaults"] = { objevitel: "no", badatel: "yes", student: "yes" };
const OLDER_OPT: GameDef["defaults"] = { objevitel: "opt", badatel: "yes", student: "yes" };
const MATH = ["matematika"];
const CZECH = ["cesky-jazyk"];

const g = (d: Omit<GameDef, "ready" | "levels" | "maxGrade"> & Partial<Pick<GameDef, "ready" | "levels" | "maxGrade">>): GameDef => ({ ready: false, levels: [1, 2, 3], maxGrade: 13, ...d });

/** Games in the order of the menu. The matrix of ADR-028 is in `defaults`. */
export const GAMES: GameDef[] = [
  g({ id: "pexeso-obrazky", title: "Obrázkové pexeso", kidTitle: "Pexeso", desc: "Najdi dvojice obrázků a slov.", icon: "🃏", minGrade: 1, defaults: YOUNG_OPT, tier: "younger", subjects: [], reading: 1, needs: "dvojice s obrázkem nebo krátkým slovem (learningItems s emoji, krátké kartičky)", amount: (m) => m.simplePairs.length, minAmount: 3, minutes: "3–5 min", audio: "optional", images: true, scoring: "auto", evidence: "practice", ready: true }),
  g({ id: "pexeso-znalosti", title: "Vědomostní pexeso", desc: "Najdi pojem a jeho dvojici: slovíčko, definici, výsledek.", icon: "🧠", minGrade: 3, defaults: OLDER, tier: "older", subjects: [], reading: 2, needs: "dvojice pojmů (kartičky, learningItems s překladem)", amount: (m) => m.pairs.filter((p) => p.a.length <= 60 && p.b.length <= 80).length, minAmount: 4, minutes: "5–8 min", audio: "none", images: false, scoring: "auto", evidence: "practice", ready: true }),
  g({ id: "dvojice", title: "Spojování dvojic", kidTitle: "Spoj dvojice", desc: "Spoj obrázek se slovem.", icon: "🔗", minGrade: 1, defaults: YOUNG_OPT, tier: "younger", subjects: [], reading: 1, needs: "dvojice s obrázkem nebo krátkým slovem", amount: (m) => m.simplePairs.length, minAmount: 3, minutes: "3–5 min", audio: "optional", images: true, scoring: "auto", evidence: "medium", ready: true }),
  g({ id: "souvislosti", title: "Spojování souvislostí", desc: "Přiřaď k sobě, co patří dohromady.", icon: "🧩", minGrade: 3, defaults: OLDER, tier: "older", subjects: [], reading: 2, needs: "dvojice pojmů (kartičky, learningItems s překladem)", amount: (m) => m.pairs.length, minAmount: 4, minutes: "4–8 min", audio: "none", images: false, scoring: "auto", evidence: "medium", ready: true }),
  g({ id: "trideni-jednoduche", title: "Jednoduché třídění", kidTitle: "Roztřiď", desc: "Dej obrázky do správné skupiny.", icon: "🧺", minGrade: 1, defaults: YOUNG_OPT, tier: "younger", subjects: [], reading: 1, needs: "kategorie a položky (categories, learningItems s categoryIds)", amount: (m) => (m.categories.length >= 2 ? m.categories.reduce((n, c) => n + c.items.length, 0) : 0), minAmount: 4, minutes: "3–5 min", audio: "optional", images: true, scoring: "auto", evidence: "medium", ready: true }),
  g({ id: "trideni", title: "Třídění do kategorií", desc: "Roztřiď pojmy do skupin.", icon: "🗂️", minGrade: 3, defaults: OLDER, tier: "older", subjects: [], reading: 2, needs: "kategorie a položky (categories, learningItems s categoryIds)", amount: (m) => (m.categories.length >= 2 ? m.categories.reduce((n, c) => n + c.items.length, 0) : 0), minAmount: 6, minutes: "4–8 min", audio: "none", images: false, scoring: "auto", evidence: "medium", ready: true }),
  g({ id: "pravda-lez", title: "Pravda nebo lež", desc: "Rozhodni, jestli tvrzení platí. Vysvětlení ukáže správnou informaci.", icon: "⚖️", minGrade: 1, defaults: OLDER_OPT, tier: "older", subjects: [], reading: 2, needs: "tvrzení (statements nebo otázky pravda/nepravda)", amount: (m) => m.statements.length, minAmount: 4, minutes: "3–6 min", audio: "optional", images: false, scoring: "auto", evidence: "weak", ready: true }),
  g({ id: "seradit", title: "Seřaď správně", kidTitle: "Poskládej", desc: "Seřaď kroky nebo obrázky ve správném pořadí.", icon: "🔢", minGrade: 1, defaults: ALL, tier: "older", subjects: [], reading: 1, needs: "pořadí (sequences)", amount: (m) => m.sequences.length, minAmount: 1, minutes: "2–5 min", audio: "optional", images: true, scoring: "auto", evidence: "medium", ready: true }),
  // Etapa 3–4 (registered for the matrix; offered once `ready`).
  g({ id: "pismena", title: "Poznávání písmen", kidTitle: "Písmenka", desc: "Najdi písmeno a první písmeno slova.", icon: "🔤", minGrade: 1, maxGrade: 3, defaults: YOUNG, tier: "younger", subjects: [], reading: 0, needs: "slova s obrázkem (learningItems s emoji)", amount: (m) => A.letters(m), minAmount: 4, minutes: "3–5 min", audio: "optional", images: true, scoring: "auto", evidence: "medium" , ready: true}),
  g({ id: "slabiky", title: "Skládání slov ze slabik", kidTitle: "Slabiky", desc: "Slož slovo ze slabik.", icon: "🧱", minGrade: 1, maxGrade: 3, defaults: YOUNG, tier: "younger", subjects: [], reading: 1, needs: "slova s ověřenými slabikami (learningItems.syllables)", amount: (m) => A.syllables(m), minAmount: 3, minutes: "3–5 min", audio: "optional", images: true, scoring: "auto", evidence: "medium" , ready: true}),
  g({ id: "doplnit-pismeno", title: "Doplň písmenko", kidTitle: "Doplň písmenko", desc: "Doplň chybějící písmeno ve slově.", icon: "✏️", minGrade: 1, maxGrade: 3, defaults: YOUNG, tier: "younger", subjects: [], reading: 1, needs: "krátká slova s obrázkem (learningItems s emoji)", amount: (m) => A.missing(m), minAmount: 4, minutes: "3–5 min", audio: "optional", images: true, scoring: "auto", evidence: "medium" , ready: true}),
  g({ id: "pocitani-obrazku", title: "Počítání obrázků", kidTitle: "Počítej", desc: "Spočítej obrázky a vyber číslo.", icon: "🍎", minGrade: 1, maxGrade: 2, defaults: YOUNG, tier: "younger", subjects: MATH, reading: 0, needs: "matematické téma (úlohy se vytvoří samy)", amount: () => 99, minAmount: 1, minutes: "3–5 min", audio: "optional", images: true, scoring: "auto", evidence: "medium" , ready: true}),
  g({ id: "poslech", title: "Poslech a výběr obrázku", kidTitle: "Poslouchej a vyber", desc: "Poslechni si slovo a vyber obrázek.", icon: "👂", minGrade: 1, defaults: ALL, tier: "younger", subjects: [], reading: 0, needs: "slova s obrázkem (learningItems s emoji)", amount: (m) => A.listen(m), minAmount: 4, minutes: "3–5 min", audio: "required", images: true, scoring: "auto", evidence: "medium" , ready: true}),
  g({ id: "doplnovani", title: "Doplňování znalostí", desc: "Doplň chybějící slovo do věty.", icon: "📝", minGrade: 3, defaults: OLDER, tier: "older", subjects: [], reading: 2, needs: "věty s mezerou (fillInTheBlank)", amount: (m) => A.blanks(m), minAmount: 3, minutes: "4–8 min", audio: "none", images: false, scoring: "auto", evidence: "strong" , ready: true}),
  g({ id: "pravopis", title: "Český pravopis", desc: "Doplň i/y a vyber správný tvar slova.", icon: "🖋️", minGrade: 1, defaults: OLDER_OPT, tier: "older", subjects: CZECH, reading: 2, needs: "věty s mezerou a možnostmi (fillInTheBlank s options)", amount: (m) => A.spelling(m), minAmount: 3, minutes: "4–8 min", audio: "none", images: false, scoring: "auto", evidence: "medium" , ready: true}),
  g({ id: "anglicke-vety", title: "Skládání anglických vět", desc: "Slož větu ze slov.", icon: "💬", minGrade: 3, defaults: OLDER, tier: "older", subjects: [], reading: 2, needs: "věty rozdělené na slova (sentenceBuilding)", amount: (m) => A.sentences(m), minAmount: 2, minutes: "4–8 min", audio: "optional", images: false, scoring: "auto", evidence: "strong" , ready: true}),
  g({ id: "slovicka", title: "Anglická slovíčka", kidTitle: "Slovíčka", desc: "Slovíčko k obrázku, napiš slovíčko.", icon: "🇬🇧", minGrade: 1, defaults: ALL, tier: "older", subjects: [], reading: 1, needs: "anglická slovíčka (learningItems s lang en, kartičky)", amount: (m) => A.vocab(m), minAmount: 4, minutes: "3–8 min", audio: "optional", images: true, scoring: "auto", evidence: "strong" , ready: true}),
  g({ id: "obrazky", title: "Obrázkové testy", kidTitle: "Poznej podle obrázku", desc: "Poznej, co je na obrázku.", icon: "🖼️", minGrade: 1, defaults: ALL, tier: "older", subjects: [], reading: 1, needs: "obrázky (learningItems s emoji nebo imageActivities)", amount: (m) => A.pictures(m), minAmount: 4, minutes: "3–6 min", audio: "optional", images: true, scoring: "auto", evidence: "medium" , ready: true}),
  g({ id: "slepa-mapa", title: "Slepé mapy a popisky", desc: "Pojmenuj označená místa na obrázku.", icon: "🗺️", minGrade: 3, defaults: OLDER, tier: "older", subjects: [], reading: 2, needs: "obrázek s oblastmi (imageActivities)", amount: (m) => A.maps(m), minAmount: 1, minutes: "4–8 min", audio: "none", images: true, scoring: "auto", evidence: "strong" , ready: true}),
  g({ id: "hledej-chybu", title: "Hledej chybu", desc: "Najdi chybu a oprav ji.", icon: "🔍", minGrade: 3, defaults: OLDER, tier: "older", subjects: [], reading: 2, needs: "texty s chybou (errorDetection)", amount: (m) => A.errors(m), minAmount: 2, minutes: "4–8 min", audio: "none", images: false, scoring: "auto", evidence: "strong" , ready: true}),
  g({ id: "detektiv", title: "Detektivní úlohy", desc: "Poznej pojem podle indicií.", icon: "🕵️", minGrade: 1, defaults: OLDER_OPT, tier: "older", subjects: [], reading: 2, needs: "hádanky s indiciemi (riddles)", amount: (m) => A.riddles(m), minAmount: 2, minutes: "4–8 min", audio: "optional", images: false, scoring: "auto", evidence: "strong" , ready: true}),
  g({ id: "vysvetli", title: "Vysvětli vlastními slovy", desc: "Napiš vysvětlení a porovnej ho se vzorem.", icon: "💡", minGrade: 3, defaults: OLDER, tier: "older", subjects: [], reading: 2, needs: "otevřené otázky se vzorovou odpovědí", amount: (m) => A.opens(m), minAmount: 1, minutes: "5–10 min", audio: "none", images: false, scoring: "self", evidence: "practice" , ready: true}),
  g({ id: "nasobilka", title: "Násobilka a dělení", desc: "Trénink v Matematické rozcvičce.", icon: "✖️", minGrade: 2, defaults: OLDER, tier: "older", subjects: MATH, reading: 1, needs: "matematické téma", amount: () => 99, minAmount: 1, minutes: "5 min", audio: "none", images: false, scoring: "auto", evidence: "strong" , ready: true, link: "math"}),
  g({ id: "scitani-20", title: "Sčítání a odčítání do 20", kidTitle: "Počítání do 20", desc: "Sčítání a odčítání s obrázky.", icon: "➕", minGrade: 1, defaults: YOUNG_OPT, tier: "younger", subjects: MATH, reading: 0, needs: "matematické téma", amount: () => 99, minAmount: 1, minutes: "3–5 min", audio: "optional", images: true, scoring: "auto", evidence: "strong" , ready: true}),
  g({ id: "prevody", title: "Převody jednotek", desc: "Převeď jednotky délky, hmotnosti a času.", icon: "📏", minGrade: 3, defaults: OLDER, tier: "older", subjects: MATH, reading: 2, needs: "matematické téma", amount: () => 0, minAmount: 1, minutes: "5 min", audio: "none", images: false, scoring: "auto", evidence: "strong" }),
  g({ id: "slovni-ulohy", title: "Pokročilé slovní úlohy", desc: "Slovní úlohy z učiva.", icon: "📖", minGrade: 3, defaults: OLDER, tier: "older", subjects: MATH, reading: 2, needs: "číselné otázky s delším zadáním", amount: () => 0, minAmount: 3, minutes: "5–10 min", audio: "none", images: false, scoring: "auto", evidence: "strong" }),
];

export const gameById = (id: string) => GAMES.find((x) => x.id === id);

export type Unavailable = "no-access" | "hidden" | "profile" | "grade" | "subject" | "data" | "device" | "not-ready";

export const UNAVAILABLE_TEXT: Record<Unavailable, string> = {
  "no-access": "dítě nemá přístup k tématu",
  hidden: "skryto rodičem",
  profile: "nehodí se k profilu (lze povolit)",
  grade: "mimo doporučený ročník",
  subject: "nehodí se k předmětu",
  data: "téma nemá potřebné podklady",
  device: "zařízení neumí přečíst nahlas",
  "not-ready": "připravujeme",
};

export interface AvailabilityCtx {
  /** The child may open the topic (approved and assigned). */
  access: boolean;
  grade: number;
  subject: string;
  learning: EffectiveLearning;
  material: Material;
  /** A voice for the needed language exists on the device. */
  voice: boolean;
}

export type Availability = { ok: true; amount: number } | { ok: false; reason: Unavailable; amount: number };

/** Steps 1–7 of the specification, in that order. */
export function availability(def: GameDef, ctx: AvailabilityCtx): Availability {
  const amount = def.amount(ctx.material, ctx.grade);
  const no = (reason: Unavailable): Availability => ({ ok: false, reason, amount });
  if (!ctx.access) return no("no-access");
  if (!def.ready) return no("not-ready");
  const sw = ctx.learning.games[def.id] ?? "auto";
  if (sw === "off") return no("hidden");
  if (def.subjects.length && !def.subjects.includes(subjectKey(ctx.subject))) return no("subject");
  if (sw === "auto") {
    const d = def.defaults[ctx.learning.profile];
    const lvl = ctx.learning.level(ctx.subject);
    // An optional game opens by the subject level: younger games for a beginner, older ones for an advanced child.
    const byLevel = d === "opt" && ((def.tier === "younger" && lvl === 1) || (def.tier === "older" && lvl === 3));
    if (d === "no" || (d === "opt" && !byLevel)) return no("profile");
    if (ctx.grade < def.minGrade - (lvl === 3 ? 1 : 0) || ctx.grade > def.maxGrade + (lvl === 1 ? 2 : 0)) return no("grade");
  }
  if (amount < def.minAmount) return no("data");
  if (def.audio === "required" && !ctx.voice) return no("device");
  return { ok: true, amount };
}
