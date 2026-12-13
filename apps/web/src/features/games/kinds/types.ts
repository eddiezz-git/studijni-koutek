import type { GameAnswer } from "@sk/practice";
import type { Speaker } from "../speak";

export interface KindProps<T> {
  data: T;
  /** Beginning reader: big pictures, one instruction, read-aloud first. */
  young: boolean;
  speaker: Speaker;
  readAloud: boolean;
  sounds: boolean;
  /** Language of the topic (English words are read in English). */
  lang: string;
  onAnswer: (a: GameAnswer) => void;
  /** All tasks done; extra = moves beyond the minimum (pexeso turns). */
  onDone: (extra?: number) => void;
  /** Family of the child (pictures are loaded from it). */
  familyId: string;
}

/** Wait before the next task; instant when animations are reduced. */
export const pause = (ms: number) => (matchMedia("(prefers-reduced-motion: reduce)").matches ? Math.min(ms, 400) : ms);
