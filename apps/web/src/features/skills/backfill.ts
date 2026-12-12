// Retro-compute skill mastery from stored attempts with per-question answers (ADR-026).
import { appendEvents, mastery } from "@sk/practice";
import type { SkillDoc, SkillEvent } from "@sk/schema";
import { doc, setDoc, collection } from "firebase/firestore";
import { db } from "../../firebase";
import { listAttempts, type Topic } from "../../data/repo";
import { listSkills } from "../../data/skills";
import { todayIso } from "../../data/rewards";

const toDate = (t: unknown) => (t as { toDate?: () => Date })?.toDate?.() ?? (typeof t === "string" ? new Date(t) : null);

/**
 * For each child of the topic and each skill without its own record yet, rebuild the
 * history from attempts that contain answers. Attempts without per-question answers
 * give no skill evidence (no invented levels). Skills that already have records are
 * left alone, so running it twice does not count anything twice.
 */
export async function backfillTopic(f: string, topic: Topic): Promise<{ studentId: string; skills: number; answers: number }[]> {
  const byQ = new Map(topic.questions.map((q) => [q.id, q]));
  const out: { studentId: string; skills: number; answers: number }[] = [];
  for (const s of topic.studentIds) {
    const [attempts, existing] = await Promise.all([listAttempts(f, s).catch(() => []), listSkills(f, s)]);
    const have = new Set(existing.map((k) => k.skillId));
    const mine = attempts.filter((a) => a.topicId === topic.id && Array.isArray(a.answers) && a.answers.length).sort((a, b) => (toDate(a.finishedAt)?.getTime() ?? 0) - (toDate(b.finishedAt)?.getTime() ?? 0));
    const events = new Map<string, { list: SkillEvent[]; level: number; peak: number; ids: string[] }>();
    let answers = 0;
    for (const at of mine) {
      const d = toDate(at.finishedAt);
      const day = d ? todayIso(d) : todayIso();
      const add = new Map<string, SkillEvent[]>();
      for (const a of at.answers) {
        if (a.outcome === "review") continue;
        const q = byQ.get(a.questionId);
        const skillId = q?.skillId;
        if (!skillId || have.has(skillId)) continue;
        const e: SkillEvent = { q: `${topic.id}/${a.questionId}`, d: day, o: a.outcome === "correct" ? "c" : "x", h: a.hintLevel ?? (a.hintUsed ? 1 : 0), ...(q.difficulty ?? topic.difficulty ? { k: q.difficulty ?? topic.difficulty } : {}) };
        add.set(skillId, [...(add.get(skillId) ?? []), e]);
        answers++;
      }
      for (const [k, list] of add) {
        const cur = events.get(k) ?? { list: [], level: 0, peak: 0, ids: [] };
        cur.list = appendEvents(cur.list, list);
        const st = mastery(cur.list, { level: cur.level, peak: cur.peak });
        cur.level = st.level; cur.peak = st.peak; cur.ids = [...cur.ids, at.id].slice(-10);
        events.set(k, cur);
      }
    }
    for (const [k, v] of events) {
      const title = topic.skills?.find((x) => x.id === k)?.title ?? k;
      const ev = v.list;
      const docData: SkillDoc & { attemptIds: string[] } = {
        skillId: k, title, subject: topic.subject, topicIds: [topic.id], events: ev,
        totals: { answers: ev.length, correct: ev.filter((e) => e.o === "c").length, independent: ev.filter((e) => e.o === "c" && e.h === 0).length, hints: ev.filter((e) => e.h > 0).length },
        level: v.level, peak: v.peak, updatedAt: new Date().toISOString(), attemptIds: v.ids,
      };
      await setDoc(doc(collection(db, `families/${f}/students/${s}/skills`), k), JSON.parse(JSON.stringify(docData)));
    }
    out.push({ studentId: s, skills: events.size, answers });
  }
  return out;
}
