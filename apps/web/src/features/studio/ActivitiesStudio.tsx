// Rodičovské studio → Nastavení vzdělávacích aktivit (ADR-028).
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { GAMES, LEVEL_TEXT, PROFILES, UNAVAILABLE_TEXT, effectiveLearning, profileOfGrade, subjectKey, type LearningProfileId } from "@sk/practice";
import type { GameSwitch, LearningSettings, SubjectLevel } from "@sk/schema";
import { setLearning } from "../../data/studio";
import { subjectLabel } from "../library/student";
import { canOpen, topicGames } from "../games/menu";
import { useHasVoice } from "../games/voice";
import { ChildTabs, useStudio } from "./Studio";
import { GamesDiagnostics } from "./GamesDiagnostics";

const DEFAULT_TEXT = { yes: "ano", no: "ne", opt: "volitelně" } as const;

export function ActivitiesStudio() {
  const { familyId, students, childId, patchStudent, topics } = useStudio();
  const child = students.find((s) => s.id === childId);
  const [draft, setDraft] = useState<LearningSettings>({});
  const [grade, setGrade] = useState(1);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const voice = useHasVoice();

  useEffect(() => {
    setDraft(child?.learning ?? {});
    setGrade(child?.grade ?? 1);
    setMsg("");
    setPreview(false);
  }, [child?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const learning = useMemo(() => effectiveLearning(grade, draft), [grade, draft]);
  const childTopics = useMemo(() => (topics ?? []).filter((t) => child && t.studentIds.includes(child.id) && t.status !== "archived"), [topics, child]);
  const subjects = useMemo(() => [...new Set(childTopics.map((t) => subjectKey(t.subject)))].sort(), [childTopics]);

  if (!child) return <main className="page"><h1>Nastavení vzdělávacích aktivit</h1><p className="muted">Načítám…</p></main>;

  const set = (patch: Partial<LearningSettings>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setMsg("");
  };
  const setGame = (id: string, v: GameSwitch) => {
    const games = { ...(draft.games ?? {}) };
    if (v === "auto") delete games[id];
    else games[id] = v;
    set({ games });
  };
  const setSubject = (subject: string, v: SubjectLevel) => {
    const subjects2 = { ...(draft.subjects ?? {}) };
    if (v === "standard") delete subjects2[subject];
    else subjects2[subject] = v;
    set({ subjects: subjects2 });
  };
  const save = async (next = draft, g = grade) => {
    setBusy(true);
    try {
      const clean = JSON.parse(JSON.stringify(next)) as LearningSettings;
      await setLearning(familyId, child.id, clean, g);
      patchStudent(child.id, { learning: clean, grade: g });
      setMsg("Uloženo ✓");
    } catch (e) {
      setMsg(`Uložení se nepovedlo: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };
  const reset = () => {
    // Recommended settings of the grade; the parent's game exceptions are kept (specification 2).
    const next: LearningSettings = draft.games && Object.keys(draft.games).length ? { games: draft.games } : {};
    setDraft(next);
    void save(next);
  };
  const auto = profileOfGrade(grade);

  return (
    <main className="page activities-studio">
      <h1>Nastavení vzdělávacích aktivit</h1>
      <p className="muted">Hry se skládají samy z učiva. Tady určíš, které hry a jak dlouhé dítě dostane.</p>
      <ChildTabs />

      <section className="card stack">
        <h2>{child.avatar ?? "🙂"} {child.displayName}</h2>
        <div className="row-wrap">
          <label className="field">
            <span>Ročník</span>
            <select value={grade} onChange={(e) => { setGrade(Number(e.target.value)); setMsg(""); }}>
              {Array.from({ length: 9 }, (_, i) => i + 1).map((g) => <option key={g} value={g}>{g}. třída</option>)}
            </select>
          </label>
          <label className="field">
            <span>Vzdělávací profil</span>
            <select value={draft.profile ?? ""} onChange={(e) => set({ profile: (e.target.value || undefined) as LearningProfileId | undefined })}>
              <option value="">Podle ročníku ({PROFILES[auto].title})</option>
              {Object.values(PROFILES).map((p) => <option key={p.id} value={p.id}>{p.icon} {p.title} ({p.grades})</option>)}
            </select>
          </label>
          <label className="field">
            <span>Délka her</span>
            <select value={draft.length ?? "normal"} onChange={(e) => set({ length: e.target.value === "normal" ? undefined : (e.target.value as "short" | "long") })}>
              <option value="short">Krátké</option>
              <option value="normal">Standardní ({learning.def.minutes})</option>
              <option value="long">Delší</option>
            </select>
          </label>
          <label className="field">
            <span>Počet úloh ({learning.def.tasks.min}–{learning.def.tasks.max})</span>
            <input type="number" min={learning.def.tasks.min} max={learning.def.tasks.max} value={draft.tasks ?? ""} placeholder={`automaticky (${learning.tasks})`} onChange={(e) => set({ tasks: e.target.value ? Number(e.target.value) : undefined })} />
          </label>
        </div>
        <div className="row-wrap">
          <label className="check"><input type="checkbox" checked={learning.readAloud} onChange={(e) => set({ readAloud: e.target.checked })} /> Předčítání zadání</label>
          <label className="check"><input type="checkbox" checked={learning.sounds} onChange={(e) => set({ sounds: e.target.checked })} /> Zvukové efekty</label>
          <label className="check"><input type="checkbox" checked={learning.timed} onChange={(e) => set({ timed: e.target.checked })} /> Časové výzvy</label>
        </div>

        {subjects.length > 0 && (
          <>
            <h3>Úroveň v předmětech</h3>
            <p className="muted small">Nezávisle na ročníku. Začátečník dostane i hry pro mladší, pokročilý i náročnější hry.</p>
            <div className="row-wrap">
              {subjects.map((s) => (
                <label key={s} className="field">
                  <span>{subjectLabel(s)}</span>
                  <select value={learning.subjectLevel(s)} onChange={(e) => setSubject(s, e.target.value as SubjectLevel)}>
                    {(Object.keys(LEVEL_TEXT) as SubjectLevel[]).map((l) => <option key={l} value={l}>{LEVEL_TEXT[l]}</option>)}
                  </select>
                </label>
              ))}
            </div>
          </>
        )}

        <h3>Dostupnost her</h3>
        <div className="table-wrap">
          <table className="data games-table">
            <thead><tr><th>Hra</th><th>Výchozí pro profil {learning.def.title}</th><th>Nastavení</th></tr></thead>
            <tbody>
              {GAMES.map((g) => (
                <tr key={g.id}>
                  <td>
                    <strong>{g.icon} {g.title}</strong>
                    {!g.ready && <span className="tag">připravujeme</span>}
                    <div className="muted small">{g.desc}</div>
                  </td>
                  <td>{DEFAULT_TEXT[g.defaults[learning.profile]]}</td>
                  <td>
                    <select aria-label={`Nastavení hry ${g.title}`} value={draft.games?.[g.id] ?? "auto"} onChange={(e) => setGame(g.id, e.target.value as GameSwitch)}>
                      <option value="auto">Automaticky podle profilu</option>
                      <option value="on">Vždy povolit při vhodném obsahu</option>
                      <option value="off">Vždy skrýt</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="row-wrap">
          <button className="btn primary" disabled={busy} onClick={() => void save()}>Uložit nastavení</button>
          <button className="btn" disabled={busy} onClick={reset}>Obnovit doporučené nastavení podle ročníku</button>
          <button className="btn ghost" onClick={() => setPreview(!preview)} aria-expanded={preview}>👁️ Zobrazit nabídku tak, jak ji vidí {child.displayName}</button>
        </div>
        {msg && <p className={msg.startsWith("Uloženo") ? "ok" : "error"}>{msg}</p>}
      </section>

      {preview && (
        <section className="card stack" aria-label="Náhled nabídky">
          <h2>Nabídka pro {child.displayName}</h2>
          <p className="muted small">Náhled podle neuloženého nastavení. Hraní v náhledu nic nezapisuje a nepřiděluje odměny.</p>
          {childTopics.length === 0 && <p className="muted">Dítě nemá přiřazené žádné téma.</p>}
          {childTopics.map((t) => {
            const { options } = topicGames(t, { id: child.id, grade, learning: draft }, voice);
            const ok = options.filter((o) => o.state.ok);
            const missing = options.filter((o) => !o.state.ok && o.state.reason === "data" && o.def.ready);
            return (
              <div key={t.id} className="preview-topic">
                <h3>{t.title} <span className="muted small">{subjectLabel(t.subject)}{!canOpen(t, child.id) ? " · dítě téma zatím nevidí (není schválené)" : ""}</span></h3>
                {ok.length ? (
                  <div className="game-tiles">
                    {ok.map((o) => (
                      <Link key={o.def.id} className="game-tile" to={`/aktivity/nahled/${child.id}/${t.id}/${o.def.id}`} state={{ learning: draft, grade }}>
                        <span className="game-icon" aria-hidden="true">{o.def.icon}</span>
                        <span>{o.def.title}</span>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="muted">Žádná hra se z tohoto tématu zatím nedá sestavit.</p>
                )}
                {missing.length > 0 && (
                  <details>
                    <summary className="muted small">Co doplnit pro další hry ({missing.length})</summary>
                    <ul className="small">
                      {missing.map((o) => <li key={o.def.id}>{o.def.icon} {o.def.title}: {o.def.needs}</li>)}
                    </ul>
                    <p className="small"><Link to={`/ucivo/${t.id}`}>Otevřít téma</Link> a doplnit data v editoru JSON, nebo je nechat doplnit Claudem (export tématu).</p>
                  </details>
                )}
                <details>
                  <summary className="muted small">Proč některé hry chybí</summary>
                  <ul className="small">
                    {options.filter((o) => !o.state.ok && o.def.ready).map((o) => <li key={o.def.id}>{o.def.title}: {!o.state.ok ? UNAVAILABLE_TEXT[o.state.reason] : ""}</li>)}
                  </ul>
                </details>
              </div>
            );
          })}
        </section>
      )}

      <GamesDiagnostics child={child} />
    </main>
  );
}
