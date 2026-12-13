// Saving a finished game (ADR-028): one attempt document (mode "game") and the
// skills it is evidence for. No new collection, no new reward currency.
import { skillAnswers, type EffectiveLearning, type GameAnswer, type GameDef } from "@sk/practice";
import type { AttemptAnswer } from "@sk/schema";
import { deviceId } from "../device";
import { saveAttempt, type Topic } from "./repo";
import { updateSkills, type SkillChange } from "./skills";

const APP_VERSION = "0.1.0";

export function toAttemptAnswers(gameId: string, answers: GameAnswer[]): AttemptAnswer[] {
  const SELF = { ok: "dítě: mám to podobně", partly: "dítě: částečně", "not-yet": "dítě: ještě to neumím" } as const;
  return answers.map((a) => ({
    questionId: `${gameId}:${a.key}`.slice(0, 120),
    rev: 1,
    // A free answer goes to the parent's review like an open question of a quiz.
    type: a.review ? ("open" as const) : ("game" as const),
    prompt: a.prompt.slice(0, 300),
    response: a.response.slice(0, a.review ? 2000 : 300),
    expected: a.expected.slice(0, a.review ? 2000 : 300),
    outcome: a.review ? ("review" as const) : a.first ? ("correct" as const) : ("incorrect" as const),
    ...(a.review ? { reason: SELF[a.review.self] } : {}),
    ...(a.hint ? { hintLevel: a.hint, hintUsed: true } : {}),
    ...(a.skillId ? { skillId: a.skillId } : {}),
  }));
}

export async function saveGame(
  familyId: string,
  studentId: string,
  topic: Topic,
  def: GameDef,
  learning: EffectiveLearning,
  r: { answers: GameAnswer[]; extra: number; startedAt: Date; finishedAt: Date },
): Promise<SkillChange[]> {
  const id = crypto.randomUUID();
  const answers = toAttemptAnswers(def.id, r.answers).slice(0, 100);
  const correct = answers.filter((a) => a.outcome === "correct").length;
  // Not awaited before skills: offline the write waits in the Firestore queue (ADR-004).
  void saveAttempt(familyId, {
    id,
    studentId,
    topicId: topic.id,
    contentVersion: topic.contentVersion ?? 1,
    mode: "game",
    startedAt: r.startedAt,
    finishedAt: r.finishedAt,
    answers,
    score: { correct, total: answers.length },
    durationMs: r.finishedAt.getTime() - r.startedAt.getTime(),
    hintsUsed: r.answers.filter((a) => a.hint > 0).length,
    deviceId: deviceId(),
    appVersion: APP_VERSION,
    game: { id: def.id, profile: learning.profile, level: learning.level(topic.subject), evidence: def.evidence, ...(r.extra ? { extraMoves: r.extra } : {}) },
  }).catch((e: { code?: string }) => {
    if (e?.code !== "permission-denied") console.warn("Uložení hry selhalo", e);
  });
  // Evidence of the game decides what reaches the skills (a pexeso does not).
  const forSkills = toAttemptAnswers(def.id, skillAnswers(def.evidence, r.answers));
  if (!forSkills.length) return [];
  return updateSkills(familyId, studentId, topic, forSkills, id, r.finishedAt).catch(() => []);
}
