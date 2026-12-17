// Matematická rozcvička – start page: quick start, settings, times-table map, badges (ADR-023).
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BADGES, CATEGORY_LIST, COUNTS, FACT_LEVELS, defaultSettings, factDue, problemFacts, tableLevel, type MathCategory, type MathFormat, type MathMode, type MathSettings, type MathState } from "@sk/practice";
import { loadMath, rememberSettings, rememberedSettings } from "../../data/math";
import { todayIso } from "../../data/rewards";
import { StudentShell } from "../library/StudentShell";
import { KidMathHome, isBeginner } from "./KidMath";
import { useStudent } from "../library/student";
import { Modal } from "../../ui/Modal";
import { plantIcon } from "../library/Garden";
import { Dots, MapLegend, TimesMap, factLabel } from "./shared";

export interface MathRun {
  settings: MathSettings;
  mode: MathMode;
  secs?: number;
  challenge?: boolean;
  onlyFacts?: string[];
}

export function startRun(navigate: (to: string) => void, run: MathRun): void {
  try { sessionStorage.setItem("sk.math.run", JSON.stringify(run)); } catch { /* ignore */ }
  navigate("/rozcvicka/trenink");
}

export const MODES: { id: MathMode; label: string; text: string }[] = [
  { id: "smart", label: "🧠 Chytrý trénink", text: "Vybírá podle toho, co ti jde a co ještě ne." },
  { id: "learn", label: "📘 Učím se", text: "Nápovědy, vysvětlení a oprava odpovědi." },
  { id: "practice", label: "✏️ Procvičuji", text: "Hned uvidíš, jestli je to správně." },
  { id: "test", label: "📝 Test nanečisto", text: "Bez nápovědy, výsledky až na konci." },
  { id: "timed", label: "⏱️ Na čas", text: "Dobrovolně: kolik stihneš. Jen tvůj vlastní rekord." },
  { id: "fix", label: "🛠️ Opravuji chyby", text: "Příklady, které ti dřív nešly." },
];

const FORMATS: { id: MathFormat; label: string }[] = [
  { id: "result", label: "7 × 8 = ?" }, { id: "missing-b", label: "7 × ? = 56" }, { id: "missing-a", label: "? × 8 = 56" },
  { id: "compare", label: "< = >" }, { id: "truefalse", label: "Pravda / lež" }, { id: "choice", label: "Výběr z možností" },
];

/** A beginning pupil gets counting with pictures instead of times tables (ADR-030). */
export function MathHome() {
  const { profile } = useStudent();
  return isBeginner(profile) ? <KidMathHome /> : <TimesTablesHome />;
}

function TimesTablesHome() {
  const { familyId, studentId, profile, young } = useStudent();
  const navigate = useNavigate();
  const [state, setState] = useState<MathState | null>(null);
  const grade = profile?.grade ?? (young ? 1 : 4);
  const [s, setS] = useState<MathSettings>(() => rememberedSettings(studentId) ?? defaultSettings(grade));
  const [mode, setMode] = useState<MathMode>("smart");
  const [secs, setSecs] = useState(60);
  const [mapKind, setMapKind] = useState<"mul" | "div">("mul");
  const [big, setBig] = useState(false);
  const [fact, setFact] = useState<string | null>(null);
  useEffect(() => {
    loadMath(familyId, studentId).then((st) => {
      setState(st);
      if (!rememberedSettings(studentId) && st.settings) setS(st.settings);
    });
  }, [familyId, studentId]);

  const upd = (p: Partial<MathSettings>) => setS((x) => { const n = { ...x, ...p }; rememberSettings(studentId, n); return n; });
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const go = (run: MathRun) => startRun(navigate, run);
  const problems = state ? problemFacts(state) : [];
  const bigOn = s.categories.some((c) => c === "velka-nasobilka" || c === "deleni-velke");
  const tables = bigOn ? [11, 12, 13, 14, 15, 16, 17, 18, 19, 20] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const recKey = (sec: number) => Object.entries(state?.records ?? {}).filter(([k]) => k.startsWith(`${sec}|`)).reduce((m, [, v]) => Math.max(m, v), 0);

  return (
    <StudentShell>
      <main className="page math-home">
        <h1>🧮 Matematická rozcvička</h1>
        <section className="math-quick">
          <button className="btn primary big" onClick={() => go({ settings: { ...s, count: s.count || 10 }, mode: "smart" })}>▶️ Doporučený trénink</button>
          {problems.length > 0 && <button className="btn big" onClick={() => go({ settings: s, mode: "fix", onlyFacts: problems })}>🛠️ Opravit chyby ({problems.length})</button>}
        </section>

        <section className="card stack">
          <h2 className="section-title">Vlastní nastavení</h2>
          <div className="field-group">
            <span className="label">Co procvičit</span>
            <div className="chips">
              {[...CATEGORY_LIST.map((c) => ({ id: c.id as MathCategory, label: c.label })), { id: "mix" as MathCategory, label: "Kombinovaný mix" }].map((c) => (
                <button key={c.id} className={`chip${s.categories.includes(c.id) ? " on" : ""}`} aria-pressed={s.categories.includes(c.id)} onClick={() => upd({ categories: toggle(s.categories, c.id).length ? toggle(s.categories, c.id) : s.categories })}>{c.label}</button>
              ))}
            </div>
          </div>
          {s.categories.some((c) => CATEGORY_LIST.find((d) => d.id === c)?.tables) && (
            <div className="field-group">
              <span className="label">Násobilky</span>
              <div className="table-buttons">
                {tables.map((t) => (
                  <button key={t} className={`chip num${s.tables.includes(t) ? " on" : ""}`} aria-pressed={s.tables.includes(t)} onClick={() => upd({ tables: toggle(s.tables, t) })}>{t}</button>
                ))}
                <button className={`chip${s.tables.filter((t) => tables.includes(t)).length === 0 ? " on" : ""}`} onClick={() => upd({ tables: s.tables.filter((t) => !tables.includes(t)) })}>Všechny</button>
              </div>
              {bigOn && (
                <div className="chips">
                  <span className="muted small">Druhý činitel:</span>
                  {([10, 20] as const).map((u) => <button key={u} className={`chip${s.bigUpTo === u ? " on" : ""}`} onClick={() => upd({ bigUpTo: u })}>1–{u}</button>)}
                </div>
              )}
            </div>
          )}
          <div className="field-group">
            <span className="label">Obtížnost a rozsah</span>
            <div className="chips">{([1, 2, 3] as const).map((d) => <button key={d} className={`chip${s.difficulty === d ? " on" : ""}`} onClick={() => upd({ difficulty: d })}>{["Lehčí", "Střední", "Těžší"][d - 1]}</button>)}</div>
          </div>
          <div className="field-group">
            <span className="label">Počet příkladů</span>
            <div className="chips">{COUNTS.map((n) => <button key={n} className={`chip num${s.count === n ? " on" : ""}`} onClick={() => upd({ count: n })}>{n}</button>)}</div>
          </div>
          <div className="field-group">
            <span className="label">Jak zadávat</span>
            <div className="chips">{FORMATS.map((f) => <button key={f.id} className={`chip${s.formats.includes(f.id) ? " on" : ""}`} onClick={() => upd({ formats: toggle(s.formats, f.id).length ? toggle(s.formats, f.id) : s.formats })}>{f.label}</button>)}</div>
          </div>
          <div className="field-group">
            <span className="label">Režim</span>
            <div className="mode-list">
              {MODES.map((m) => (
                <button key={m.id} className={`mode-card${mode === m.id ? " on" : ""}`} aria-pressed={mode === m.id} onClick={() => setMode(m.id)}>
                  <b>{m.label}</b><span className="muted small">{m.text}</span>
                </button>
              ))}
            </div>
            {mode === "timed" && (
              <div className="chips">
                {[30, 60, 120, 180].map((x) => <button key={x} className={`chip num${secs === x ? " on" : ""}`} onClick={() => setSecs(x)}>{x} s{recKey(x) ? ` · rekord ${recKey(x)}` : ""}</button>)}
              </div>
            )}
          </div>
          <button className="btn primary big" disabled={mode === "fix" && problems.length === 0} onClick={() => go({ settings: s, mode, ...(mode === "timed" ? { secs } : {}), ...(mode === "fix" ? { onlyFacts: problems } : {}) })}>
            {mode === "fix" && problems.length === 0 ? "Zatím žádné chyby k opravě" : "Začít"}
          </button>
        </section>

        {state && (
          <section className="card stack">
            <div className="row-between wrap">
              <h2 className="section-title">Mapa násobilky</h2>
              <div className="seg-tabs small">
                <button className={mapKind === "mul" ? "on" : ""} onClick={() => setMapKind("mul")}>Násobení</button>
                <button className={mapKind === "div" ? "on" : ""} onClick={() => setMapKind("div")}>Dělení</button>
                <button className={big ? "on" : ""} onClick={() => setBig(!big)}>{big ? "Velká 11–20" : "Malá 1–10"}</button>
              </div>
            </div>
            <TimesMap state={state} kind={mapKind} from={big ? 11 : 1} cols={big ? s.bigUpTo : 10} onPick={setFact} />
            <MapLegend />
            <div className="table-trees">
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
                const tl = tableLevel(state, n);
                return <span key={n} className="table-tree" title={`Násobilka ${n}: ${tl.mastered} z 10 zvládnuto`}><span aria-hidden="true">{plantIcon("matematika", tl.level)}</span><b>{n}</b><span className="muted small">{tl.mastered}/10</span></span>;
              })}
            </div>
          </section>
        )}

        {state && (
          <section className="card">
            <h2 className="section-title">Odznaky</h2>
            <div className="badges">
              {BADGES.map((b) => (
                <div key={b.id} className={`badge${state.badges[b.id] ? " on" : ""}`} title={b.text}>
                  <span className="badge-icon" aria-hidden="true">{state.badges[b.id] ? b.icon : "🔒"}</span>
                  <b>{b.name}</b>
                  <span className="muted small">{b.text}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {fact && state && <FactDetail fact={fact} state={state} settings={s} onClose={() => setFact(null)} onPractise={() => go({ settings: { ...s, count: 5 }, mode: "learn", onlyFacts: [fact] })} />}
      </main>
    </StudentShell>
  );
}

function FactDetail({ fact, state, onClose, onPractise }: { fact: string; state: MathState; settings: MathSettings; onClose: () => void; onPractise: () => void }) {
  const f = state.facts[fact];
  const m = fact.match(/^m(\d+)x(\d+)$/) ?? fact.match(/^d(\d+):(\d+)$/);
  const lv = FACT_LEVELS[f?.lvl ?? 0]!;
  const rows = fact.startsWith("m") ? +m![1]! : +m![2]!;
  const cols = fact.startsWith("m") ? +m![2]! : +m![1]! / +m![2]!;
  return (
    <Modal title={factLabel(fact)} onClose={onClose}>
      <div className="stack">
        <p><span className={`legend-item c-${lv.color}`}>{lv.icon} {lv.name}</span></p>
        {f ? (
          <p className="muted small">Pokusů {f.a}, správně {f.c}, chybně {f.w}, s nápovědou {f.h}. Naposledy {f.last.split("-").reverse().join(". ").replace(/^0/, "")}.{f.wa.length ? ` Chybné odpovědi: ${f.wa.join(", ")}.` : ""} Další opakování: {factDue(f) <= todayIso() ? "teď" : factDue(f).split("-").reverse().join(". ")}.</p>
        ) : <p className="muted small">Tenhle příklad jsi ještě nezkoušel(a).</p>}
        <Dots rows={rows} cols={cols} />
        <button className="btn primary" onClick={onPractise}>Procvičit (5 příkladů)</button>
      </div>
    </Modal>
  );
}
