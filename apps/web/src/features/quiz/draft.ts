import { del, get, set } from "idb-keyval";
import type { AttemptAnswer, AttemptMode } from "@sk/schema";

/** Unfinished quiz kept on this device only (ARCHITECTURE.md: offline). */
export interface QuizDraft {
  id: string;
  topicId: string;
  contentVersion: number;
  mode: AttemptMode;
  itemIds: string[];
  optionOrders: Record<string, string[]>;
  answers: AttemptAnswer[];
  startedAt: string;
  hintsUsed: number;
  /** Started as today's challenge ("Dnešní výzva", ADR-017). */
  challenge?: boolean;
}

const key = (studentId: string, topicId: string) => `sk.draft.${studentId}.${topicId}`;

export const loadDraft = (studentId: string, topicId: string) => get<QuizDraft>(key(studentId, topicId)).catch(() => undefined);
export const saveDraft = (studentId: string, draft: QuizDraft) => set(key(studentId, draft.topicId), draft).catch(() => undefined);
export const clearDraft = (studentId: string, topicId: string) => del(key(studentId, topicId)).catch(() => undefined);
