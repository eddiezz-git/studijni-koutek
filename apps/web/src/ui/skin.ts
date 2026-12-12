// Child skins: "classic" (default) and "magic" (own magic-academy theme, ADR-018).
// Stored in students/{s}.theme, set by the parent. Original texts only.

export type Skin = "classic" | "magic";
export const SKINS: { id: Skin; label: string }[] = [
  { id: "classic", label: "Klasický" },
  { id: "magic", label: "Kouzelnická akademie" },
];
export function skinOf(theme?: string | null): Skin {
  return theme === "magic" ? "magic" : "classic";
}

interface SkinText {
  greeting: (vocative: string) => string;
  challenge: string;
  topics: string;
  forest: string;
  forestEmpty: string;
  pick: string;
  pickTitle: string;
  leftToPick: (stars: string) => string;
  collected: (n: number) => string;
  doneTitle: string;
  starWon: string;
  animals: string[];
}

export const TEXT: Record<Skin, SkinText> = {
  classic: {
    greeting: (v) => `Ahoj ${v}! Jdeme trénovat?`,
    challenge: "Dnešní výzva",
    topics: "Moje témata",
    forest: "Můj les",
    forestEmpty: "🌱",
    pick: "Vyber si zvířátko",
    pickTitle: "Vyber si zvířátko do lesa",
    leftToPick: (s) => `Ještě ${s} a vybereš si zvířátko.`,
    collected: (n) => `Ve sbírce máš ${n} zvířátek.`,
    doneTitle: "Hotovo pro dnešek ✓",
    starWon: "Dnešní hvězda je tvoje. Hvězda je za dokončenou výzvu.",
    animals: ["🦊", "🦔", "🐿️", "🦉", "🦌", "🐻", "🐗", "🐺", "🦡", "🐇", "🐸", "🦫", "🐞", "🦋", "🐌", "🦇"],
  },
  magic: {
    greeting: (v) => `Vítej v akademii, ${v}! Které kouzlo dnes potrénujeme?`,
    challenge: "Dnešní úkol akademie",
    topics: "Moje kouzelné knihy",
    forest: "Moje kouzelná zvířata",
    forestEmpty: "🥚",
    pick: "Vyber si kouzelného tvora",
    pickTitle: "Které kouzelné zvíře se k tobě přidá?",
    leftToPick: (s) => `Ještě ${s} a vylíhne se nový kouzelný tvor.`,
    collected: (n) => `Ve sbírce máš ${n} kouzelných tvorů.`,
    doneTitle: "Úkol akademie splněn ✓",
    starWon: "Získáváš dnešní hvězdu akademie. Hvězda je za splněný úkol.",
    animals: ["🦉", "🐉", "🦄", "🐦‍🔥", "🐈‍⬛", "🦎", "🐸", "🦇", "🐍", "🦅", "🕷️", "🐺", "🦌", "🐢", "🦋", "🐿️"],
  },
};

/** Messages after a finished quiz, by result. Random pick; classic skin keeps the plain texts. */
const MAGIC_LINES = {
  perfect: [
    "Mistrovské kouzlo! Ani jedna chyba, sovy to roznesou po celé akademii.",
    "Bezchybně! Tvoje hůlka dnes jiskří jako ohňostroj.",
    "Všechno správně. Takové kouzlo by obdivovali i staří mistři.",
    "Dokonalé! Kniha kouzel se ti sama otevřela na další stránce.",
    "Sto procent! Svíčky v knihovně se rozzářily na tvou počest.",
  ],
  good: [
    "Skvělá práce, kouzlo skoro sedí. Pár slov ještě dolaď.",
    "Výborně! Ještě chvilka tréninku a bude to bez chyby.",
    "Pěkně! Tvoje sova je na tebe pyšná.",
    "Dobře ti to šlo. Chyby si oprav a kouzlo bude silnější.",
  ],
  try: [
    "I velcí kouzelníci napoprvé občas spálí obočí. Zkus to znovu.",
    "Tohle kouzlo je zrádné. Oprav chyby a půjde to líp.",
    "Nevadí, každý mistr začínal kouřícím kotlíkem. Ještě jednou?",
    "Hůlka se dnes trochu vzpouzela. Krátký trénink to spraví.",
  ],
};

export function resultLine(skin: Skin, correct: number, total: number): string | null {
  if (skin !== "magic" || total === 0) return null;
  const p = correct / total;
  const list = p === 1 ? MAGIC_LINES.perfect : p >= 0.6 ? MAGIC_LINES.good : MAGIC_LINES.try;
  return list[Math.floor(Math.random() * list.length)]!;
}

/** Feedback after one answer in learn mode. */
export function answerLine(skin: Skin, ok: boolean, young: boolean): string {
  if (skin === "magic") return ok ? "Kouzlo se povedlo ✨" : "Kouzlo se nepovedlo";
  return ok ? (young ? "Výborně! ⭐" : "Správně") : "Ještě ne";
}
