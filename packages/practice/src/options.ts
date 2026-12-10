import { shuffle, type Rng } from "./random.js";

/**
 * Shuffle answer options and avoid putting the correct answer at the same
 * position as in the previous question too often.
 *
 * @param previousCorrectPositions positions of the correct answer in the
 *   preceding questions of the quiz (most recent last)
 */
export function arrangeOptions<T extends { id: string }>(
  options: readonly T[],
  correctIds: readonly string[],
  rng: Rng,
  previousCorrectPositions: readonly number[] = [],
): { options: T[]; correctPositions: number[] } {
  const last = previousCorrectPositions.at(-1);
  const secondLast = previousCorrectPositions.at(-2);
  const avoid = last !== undefined && last === secondLast ? last : undefined;
  const positions = (arr: T[]) => arr.flatMap((o, i) => (correctIds.includes(o.id) ? [i] : []));

  let best = shuffle(options, rng);
  // A few attempts are enough; with two options the constraint may be impossible.
  for (let attempt = 0; attempt < 6; attempt++) {
    const pos = positions(best);
    // Never three questions in a row with the correct answer at the same position.
    const clash = avoid !== undefined && pos.length === 1 && pos[0] === avoid;
    if (!clash) break;
    best = shuffle(options, rng);
  }
  return { options: best, correctPositions: positions(best) };
}
