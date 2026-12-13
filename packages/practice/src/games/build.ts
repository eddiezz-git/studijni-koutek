// Rounds of a game built from material (ADR-028). Pure: the same seed gives the
// same game, so a refreshed page can rebuild it.
import { shuffle, type Rng } from "../random.js";
import type { EffectiveLearning } from "./profile.js";
import type { CategoryMat, Material, PairMat, SequenceMat, SortItem, StatementMat } from "./material.js";
import type { Evidence } from "./registry.js";
import { buildTasks, type TaskRounds } from "./tasks.js";

export interface PexesoCard { id: string; pairKey: string; text: string; emoji?: string; lang?: string; side: "a" | "b" }
export interface PairsBoard { pairs: PairMat[]; right: PairMat[] }
export interface SortRound { categories: Omit<CategoryMat, "items">[]; items: (SortItem & { categoryId: string })[] }

export type GameRounds =
  | { kind: "pexeso"; cards: PexesoCard[]; pairs: PairMat[]; pictures: boolean }
  | { kind: "pairs"; boards: PairsBoard[]; pictures: boolean }
  | { kind: "sort"; round: SortRound }
  | { kind: "truefalse"; statements: StatementMat[] }
  | { kind: "order"; sequences: SequenceMat[] }
  | TaskRounds;

/** Ordering of material by need (weaker skills first); the default keeps a random order. */
export type Weigh = (key: string, skillId: string | undefined) => number;

const pick = <T extends { key: string; skillId?: string }>(items: T[], n: number, rng: Rng, weigh?: Weigh): T[] => {
  const mixed = shuffle(items, rng);
  if (weigh) mixed.sort((x, y) => weigh(y.key, y.skillId) - weigh(x.key, x.skillId));
  return mixed.slice(0, n);
};

export function buildGame(gameId: string, m: Material, l: EffectiveLearning, subject: string, rng: Rng, weigh?: Weigh): GameRounds | null {
  const level = l.level(subject);
  const young = l.profile === "objevitel";
  switch (gameId) {
    case "pexeso-obrazky":
    case "pexeso-znalosti": {
      const pictures = gameId === "pexeso-obrazky";
      const source = pictures ? (m.picturePairs.length >= 3 ? m.picturePairs : m.simplePairs) : m.pairs.filter((p) => p.a.length <= 60 && p.b.length <= 80);
      const range = l.def.pairs;
      const n = Math.min(source.length, level === 1 ? range.min : level === 3 ? range.max : Math.round((range.min + range.max) / 2));
      if (n < 3) return null;
      const pairs = pick(source, n, rng, weigh);
      const cards: PexesoCard[] = shuffle(
        pairs.flatMap((p) => [
          { id: `${p.key}|a`, pairKey: p.key, side: "a" as const, text: p.a, ...(p.aLang ? { lang: p.aLang } : {}), ...(pictures && p.emoji ? { emoji: p.emoji } : {}) },
          { id: `${p.key}|b`, pairKey: p.key, side: "b" as const, text: pictures && p.emoji ? p.a : p.b, ...(pictures && p.emoji ? (p.aLang ? { lang: p.aLang } : {}) : p.bLang ? { lang: p.bLang } : {}) },
        ]),
        rng,
      );
      // A picture pexeso matches the picture with its word; otherwise term with counterpart.
      if (pictures) for (const c of cards) if (c.side === "a" && c.emoji) c.text = "";
      return { kind: "pexeso", cards, pairs, pictures };
    }
    case "dvojice":
    case "souvislosti": {
      const pictures = gameId === "dvojice";
      const source = pictures ? m.simplePairs : m.pairs;
      const per = young ? 3 : level === 3 ? 6 : level === 1 ? 4 : 5;
      const total = Math.min(source.length, Math.max(per, l.tasks));
      if (total < 3) return null;
      const chosen = pick(source, total, rng, weigh);
      const boards: PairsBoard[] = [];
      for (let i = 0; i < chosen.length; i += per) {
        let board = chosen.slice(i, i + per);
        // The last board borrows pairs from the start so it has at least three.
        if (board.length < 3) board = [...board, ...chosen.slice(0, 3 - board.length)];
        boards.push({ pairs: board, right: shuffle(board, rng) });
      }
      return { kind: "pairs", boards, pictures };
    }
    case "trideni-jednoduche":
    case "trideni": {
      if (m.categories.length < 2) return null;
      const nCats = young ? 2 : Math.min(m.categories.length, level === 3 ? 4 : 3);
      const cats = shuffle(m.categories, rng).slice(0, nCats);
      const per = Math.max(2, Math.floor(l.tasks / cats.length));
      const items = shuffle(cats.flatMap((c) => pick(c.items, per, rng, weigh).map((i) => ({ ...i, categoryId: c.id }))), rng);
      return { kind: "sort", round: { categories: cats.map(({ items: _i, ...c }) => c), items } };
    }
    case "pravda-lez": {
      const s = pick(m.statements, l.tasks, rng, weigh);
      return s.length >= 3 ? { kind: "truefalse", statements: s } : null;
    }
    case "seradit": {
      const fit = m.sequences.filter((q) => (young ? q.items.length <= 5 : true));
      const s = pick(fit, Math.max(1, Math.round(l.tasks / 3)), rng, weigh);
      return s.length ? { kind: "order", sequences: s } : null;
    }
    default:
      return buildTasks(gameId, m, l, subject, rng, (x, n) => pick(x, n, rng, weigh));
  }
}

/** Result of one task of a game. */
export interface GameAnswer {
  key: string;
  skillId?: string;
  prompt: string;
  response: string;
  expected: string;
  /** Right on the first try. */
  first: boolean;
  /** Tries until right (1 = first). */
  tries: number;
  /** Highest hint shown 0–4. */
  hint: number;
  /** Free answer waiting for the parent (open question), with the child's self-assessment. */
  review?: { self: "ok" | "partly" | "not-yet" };
}

/**
 * Answers that go to the skills (mastery). A pexeso does not count: turning the
 * wrong card is memory of positions, not a gap in knowledge. A 50:50 choice
 * counts with light support, so it cannot make a skill mastered on its own.
 */
export function skillAnswers(evidence: Evidence, answers: GameAnswer[]): GameAnswer[] {
  if (evidence === "practice") return [];
  if (evidence === "weak") return answers.map((a) => ({ ...a, hint: Math.max(a.hint, 1) }));
  return answers;
}
