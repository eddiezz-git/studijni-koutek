// Adaptive choice of game material (ADR-028, etapa 5). Default mix:
// 40 % problem items, 30 % to consolidate, 20 % mastered, 10 % new;
// ratios adapt to what the topic has. Built on the child's own history only.
import { shuffle, type Rng } from "../random.js";
import { skillNeed, type SkillView } from "../adapt.js";

export type GameMode = "doporuceno" | "vse" | "nejde" | "opakovat";
export type Bucket = "problem" | "consolidate" | "mastered" | "new";

export const GAME_MODES: { id: GameMode; label: string; text: string }[] = [
  { id: "doporuceno", label: "Doporučeno pro mě", text: "Hlavně to, co ti ještě nejde, a trochu opakování." },
  { id: "vse", label: "Všechno učivo", text: "Celé téma v náhodném pořadí." },
  { id: "nejde", label: "Jen to, co mi nejde", text: "Úlohy, ve kterých chybuješ, a ty rozpracované." },
  { id: "opakovat", label: "Zopakovat starší učivo", text: "To, co už umíš a dlouho jsi neopakoval(a)." },
];

export const MIX = { problem: 0.4, consolidate: 0.3, mastered: 0.2, new: 0.1 } as const;

export interface ItemState { bucket: Bucket; /** Last practice day (for review of older material). */ last?: string }

/**
 * State of one game item from the child's skills: the item's own last answers
 * when it was played before (event q ends with ":<key>"), otherwise its skill.
 */
export function itemState(key: string, skillId: string | undefined, skills: Map<string, SkillView>, today: string): ItemState {
  const sk = skillId ? skills.get(skillId) : undefined;
  const own = sk?.events.filter((e) => e.q.endsWith(`:${key}`)) ?? [];
  const last = own[own.length - 1]?.d ?? sk?.events[sk.events.length - 1]?.d;
  if (own.length) {
    const lastO = own[own.length - 1]!;
    if (lastO.o === "x") return { bucket: "problem", ...(last ? { last } : {}) };
    const right = own.filter((e) => e.o === "c" && e.h === 0).length;
    return { bucket: right >= 2 ? "mastered" : "consolidate", ...(last ? { last } : {}) };
  }
  if (!sk) return { bucket: "new" };
  const need = skillNeed(sk, today);
  const bucket: Bucket = need === "problem" ? "problem" : need === "fine" ? "mastered" : need === "new" ? "new" : "consolidate";
  return { bucket, ...(last ? { last } : {}) };
}

/** Choose n items by mode. Items come shuffled; the order inside a bucket stays random. */
export function mixItems<T extends { key: string; skillId?: string }>(items: T[], n: number, mode: GameMode, state: (x: T) => ItemState, rng: Rng): T[] {
  const list = shuffle(items, rng);
  if (mode === "vse" || (list.length <= n && mode === "doporuceno")) return list.slice(0, n);
  const by: Record<Bucket, T[]> = { problem: [], consolidate: [], mastered: [], new: [] };
  for (const x of list) by[state(x).bucket].push(x);
  if (mode === "nejde") {
    const weak = [...by.problem, ...by.consolidate];
    return (weak.length ? weak : [...by.new, ...by.mastered]).slice(0, n);
  }
  if (mode === "opakovat") {
    const older = [...by.mastered, ...by.consolidate].sort((a, b) => (state(a).last ?? "").localeCompare(state(b).last ?? ""));
    return [...older, ...by.problem, ...by.new].slice(0, n);
  }
  // Recommended: quotas by MIX, unused quota goes to the other buckets in the same order of need.
  const order: Bucket[] = ["problem", "consolidate", "mastered", "new"];
  const take: Record<Bucket, number> = { problem: 0, consolidate: 0, mastered: 0, new: 0 };
  for (const b of order) take[b] = Math.min(by[b].length, Math.round(n * MIX[b]));
  let left = n - order.reduce((s, b) => s + take[b], 0);
  for (const b of order) {
    if (left <= 0) break;
    const extra = Math.min(left, by[b].length - take[b]);
    take[b] += extra;
    left -= extra;
  }
  return shuffle(order.flatMap((b) => by[b].slice(0, take[b])), rng).slice(0, n);
}
