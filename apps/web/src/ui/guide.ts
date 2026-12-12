// Animal guide (ADR-021): short Czech templates reacting to real events.
// No online AI. Texts are neutral in gender of the child and of the guide.

export const DEFAULT_GUIDES = ["🦊", "🦉", "🦔", "🐿️"];

const pick = <T,>(list: T[], seed?: number) => list[Math.abs(seed ?? Math.floor(Math.random() * 1e9)) % list.length]!;

export type GuideEvent =
  | { kind: "hello"; name: string; challenge?: string }
  | { kind: "back"; name: string }
  | { kind: "wrong" }
  | { kind: "corrected" }
  | { kind: "improved"; skill: string; correct: number; total: number }
  | { kind: "done" };

export function guideLine(e: GuideEvent, seed?: number): string {
  switch (e.kind) {
    case "hello":
      return e.challenge
        ? pick([`Ahoj ${e.name}! ${e.challenge}`, `Ahoj ${e.name}! Mám pro tebe dnešní výzvu. ${e.challenge}`, `Čau ${e.name}! ${e.challenge} Jdeme na to?`], seed)
        : pick([`Ahoj ${e.name}! Co si dnes vyzkoušíme?`, `Ahoj ${e.name}! Vyber si, co tě láká.`, `Čau ${e.name}! Kam se dnes podíváme?`], seed);
    case "back":
      return pick([`To je dobře, že jsi zpátky, ${e.name}. Dáme si něco krátkého?`, `Ahoj ${e.name}, chyběl mi tu parťák. Začneme zlehka?`], seed);
    case "wrong":
      return pick(["Tohle je trochu zapeklité. Zkusíme to po menších krocích?", "Nevadí, chyba patří k učení. Podívej se na vysvětlení.", "Skoro! Mrkni, kde se to zamotalo."], seed);
    case "corrected":
      return pick(["Teď už se ti to povedlo!", "Napodruhé to sedí. Výborně!", "Vidíš, opravit se dá všechno."], seed);
    case "improved":
      return pick([`Pamatuješ, jak nám minule nešlo „${e.skill}“? Dnes máš ${e.correct} z ${e.total} správně.`, `„${e.skill}“ se zlepšuje. Dnes ${e.correct} z ${e.total} správně!`], seed);
    case "done":
      return pick(["Dobrá práce na dnešek.", "Trénink hotový. Rostlinky ti rostou.", "Hotovo! Příště zase."], seed);
  }
}
