// Which games a child gets for a topic (ADR-028): one place for the menu,
// a direct link, the daily challenge and the parent's preview.
import { GAMES, availability, effectiveLearning, materialOf, type Availability, type EffectiveLearning, type GameDef, type Material } from "@sk/practice";
import type { LearningSettings } from "@sk/schema";
import type { Topic } from "../../data/repo";

export interface ChildLike {
  id: string;
  grade: number;
  learning?: LearningSettings;
}

export interface GameOption {
  def: GameDef;
  state: Availability;
}

/** The child may open the topic: approved and assigned (mirrors the security rule). */
export const canOpen = (t: Topic, childId: string) => t.status === "approved" && t.studentIds.includes(childId);

export function learningOf(child: ChildLike): EffectiveLearning {
  return effectiveLearning(child.grade, child.learning);
}

export function topicGames(t: Topic, child: ChildLike, voice: (lang: string) => boolean): { options: GameOption[]; material: Material; learning: EffectiveLearning } {
  const learning = learningOf(child);
  const material = materialOf(t, child.grade);
  const options = GAMES.map((def) => ({
    def,
    state: availability(def, { access: canOpen(t, child.id), grade: child.grade, subject: t.subject, learning, material, voice: voice(t.lang) }),
  }));
  return { options, material, learning };
}

/** Only the games the child may play (hidden ones are not shown at all, not even greyed out). */
export const playable = (o: GameOption[]) => o.filter((x) => x.state.ok);
