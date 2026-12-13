// Per-child skill mastery (ADR-019): families/{f}/students/{s}/skills/{skillId}.
import type { AttemptAnswer, SkillDoc, SkillEvent } from "@sk/schema";
import { MASTERY, appendEvents, mastery } from "@sk/practice";
import { collection, doc, getDoc, getDocs, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import type { Topic } from "./repo";
import { todayIso } from "./rewards";

const col = (f: string, s: string) => collection(db, `families/${f}/students/${s}/skills`);

export interface SkillChange {
  skillId: string;
  title: string;
  before: number;
  after: number;
  peak: number;
}

export async function listSkills(f: string, s: string): Promise<SkillDoc[]> {
  try {
    return (await getDocs(col(f, s))).docs.map((d) => d.data() as SkillDoc);
  } catch {
    return [];
  }
}

/** Events of one finished quiz, grouped by skill (answers without a skill are skipped). */
export function eventsBySkill(topic: Topic, answers: AttemptAnswer[], now: Date): Map<string, SkillEvent[]> {
  const out = new Map<string, SkillEvent[]>();
  const byId = new Map(topic.questions.map((q) => [q.id, q]));
  for (const a of answers) {
    if (a.outcome === "review") continue;
    const q = byId.get(a.questionId);
    const skillId = a.skillId ?? q?.skillId;
    if (!skillId) continue;
    const e: SkillEvent = { q: `${topic.id}/${a.questionId}`, d: todayIso(now), o: a.outcome === "correct" ? "c" : "x", h: a.hintLevel ?? (a.hintUsed ? 1 : 0), k: q?.difficulty ?? topic.difficulty };
    out.set(skillId, [...(out.get(skillId) ?? []), e]);
  }
  return out;
}

/**
 * Add a finished quiz to the child's skills. One read and one write per skill.
 * The attempt id is remembered so a repeated save (refresh, retry) is not counted twice.
 */
export async function updateSkills(f: string, s: string, topic: Topic, answers: AttemptAnswer[], attemptId: string, now = new Date(), titles: Record<string, string> = {}): Promise<SkillChange[]> {
  const groups = eventsBySkill(topic, answers, now);
  const changes: SkillChange[] = [];
  for (const [skillId, add] of groups) {
    const ref = doc(col(f, s), skillId);
    let prev: (SkillDoc & { attemptIds?: string[] }) | null = null;
    try {
      const snap = await getDoc(ref);
      prev = snap.exists() ? (snap.data() as SkillDoc & { attemptIds?: string[] }) : null;
    } catch {
      prev = null;
    }
    if (prev?.attemptIds?.includes(attemptId)) continue;
    const events = appendEvents(prev?.events ?? [], add);
    const state = mastery(events, prev ? { level: prev.level, peak: prev.peak } : undefined);
    const title = topic.skills?.find((k) => k.id === skillId)?.title ?? titles[skillId] ?? prev?.title ?? skillId;
    const t = prev?.totals ?? { answers: 0, correct: 0, independent: 0, hints: 0 };
    const next: SkillDoc & { attemptIds: string[] } = {
      skillId,
      title,
      subject: topic.subject,
      topicIds: [...new Set([...(prev?.topicIds ?? []), topic.id])].slice(-20),
      events,
      totals: {
        answers: t.answers + add.length,
        correct: t.correct + add.filter((e) => e.o === "c").length,
        independent: t.independent + add.filter((e) => e.o === "c" && e.h === 0).length,
        hints: t.hints + add.filter((e) => e.h > 0).length,
      },
      level: state.level,
      peak: state.peak,
      updatedAt: now.toISOString(),
      attemptIds: [...(prev?.attemptIds ?? []), attemptId].slice(-10),
    };
    await setDoc(ref, next).catch(() => undefined);
    changes.push({ skillId, title, before: prev?.level ?? 0, after: state.level, peak: state.peak });
  }
  return changes;
}

export const SKILL_EVENTS_MAX = MASTERY.maxEvents;
