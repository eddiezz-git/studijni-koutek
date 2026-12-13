// Older topic → more games (ADR-028, etapa 6): what the topic gives now, and a
// prompt with the topic JSON for Claude to add game data. The result goes back
// through "Upravit obsah (JSON)", which keeps ids, history, exam date and children.
import { useState } from "react";
import { PROFILES, effectiveLearning } from "@sk/practice";
import type { Topic } from "../../data/repo";
import { topicToPackageTopic } from "../../data/studio";
import { playable, topicGames } from "../games/menu";
import { useHasVoice } from "../games/voice";
import { useStudio } from "./Studio";

export function gamesBackfillPrompt(profileLine: string): string {
  return `Doplň do tohoto tématu Studijního koutku herní podklady (formát rsp.package v1, pole learningItems, categories, sequences, statements, riddles, fillInTheBlank, sentenceBuilding, errorDetection).

Pravidla:
- Profil dítěte: ${profileLine}
- Neměň nic, co už v tématu je: id, otázky, výpisky, kartičky, dovednosti, examRef ani externalKey zůstanou beze změny.
- Přidej jen to, co z učiva tématu jednoznačně plyne. Každá hra musí mít právě jednu správnou odpověď. Nic nevymýšlej.
- Objevitel (1.–2. třída): learningItems s emoji a krátkými slovy, jednoduché kategorie, pořadí s obrázky, u češtiny ověřené slabiky (syllables).
- Badatel (3.–5. třída): pojmy a souvislosti, kategorie, pořadí, tvrzení s opravou (correction), detektivní hádanky (3–4 indicie), věty s mezerou ___, texty s jednou chybou, u angličtiny skládání vět.
- Každá nová položka má id a skillId ze seznamu skills.
- Výstup je celé téma jako platný JSON (objekt balíčku se schema, schemaVersion a topics) v bloku \`\`\`json.

Téma:
`;
}

export function GamesBackfill({ topic }: { topic: Topic }) {
  const { students } = useStudio();
  const voice = useHasVoice();
  const [copied, setCopied] = useState(false);
  const kids = students.filter((s) => topic.studentIds.includes(s.id));
  const rows = kids.map((k) => {
    const g = topicGames({ ...topic, status: "approved" }, k, voice);
    return { k, ok: playable(g.options), missing: g.options.filter((o) => !o.state.ok && o.state.reason === "data" && o.def.ready && o.def.defaults[g.learning.profile] !== "no"), profile: g.learning.profile };
  });
  const first = kids[0];
  const line = first ? (() => { const l = effectiveLearning(first.grade, first.learning); return `${PROFILES[l.profile].title} (${first.grade}. třída)`; })() : `${topic.grade}. třída`;
  const copy = async () => {
    const json = JSON.stringify({ schema: "rsp.package", schemaVersion: 1, topics: [topicToPackageTopic(topic)] }, null, 2);
    await navigator.clipboard.writeText(`${gamesBackfillPrompt(line)}\`\`\`json\n${json}\n\`\`\``).catch(() => undefined);
    setCopied(true);
  };
  if (!kids.length) return null;
  return (
    <section className="card stack">
      <h2>🎲 Hry z tohoto tématu</h2>
      {rows.map(({ k, ok, missing, profile }) => (
        <div key={k.id}>
          <p><strong>{k.displayName}</strong> ({PROFILES[profile].title}): {ok.length ? ok.map((o) => o.def.title).join(", ") : "zatím žádná hra"}</p>
          {missing.length > 0 && <p className="muted small">Doplněním podkladů přibude: {missing.map((o) => `${o.def.title} (${o.def.needs})`).join("; ")}.</p>}
        </div>
      ))}
      <div className="row-wrap">
        <button className="btn" onClick={() => void copy()}>📋 Zkopírovat prompt a téma pro Clauda</button>
      </div>
      {copied && <p className="ok small">Zkopírováno. Vlož do chatu s Claudem, výsledek pak vlož přes „Upravit obsah (JSON)“. Historie výsledků, id, termín písemky i přiřazení dětem zůstanou.</p>}
    </section>
  );
}
