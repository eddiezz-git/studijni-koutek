import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, Navigate, Route, Routes } from "react-router-dom";
import { listStudents, type Student, type Topic } from "../../data/repo";
import { publishProfiles } from "../../data/publicProfiles";
import { watchAllTopics } from "../../data/studio";
import { AccountBar } from "../../ui/AccountSwitcher";
import { GradesPage } from "./GradesPage";
import { ImportPage } from "./ImportPage";
import { Overview } from "./Overview";
import { ResultsPage } from "./ResultsPage";
import { SettingsPage } from "./SettingsPage";
import { TopicDetail } from "./TopicDetail";
import { KnowledgeMap } from "./KnowledgeMap";
import { MathStudio } from "./MathStudio";
import { HabitsStudio } from "./HabitsStudio";
import { SkillsBackfill } from "./SkillsBackfill";
import { TopicsPage } from "./TopicsPage";
import { ActivitiesStudio } from "./ActivitiesStudio";
import { GamePreview } from "../games/GamePreview";

interface StudioCtx {
  familyId: string;
  students: Student[];
  /** Local update after a write (focus, showGrades). */
  patchStudent: (id: string, patch: Partial<Student>) => void;
  topics: Topic[] | null;
  error: string;
  studentName: (id: string) => string;
  /** Child selected in Výsledky and Známky (kept when switching between them). */
  childId: string;
  setChildId: (id: string) => void;
}

const Ctx = createContext<StudioCtx | null>(null);

export function useStudio(): StudioCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStudio outside Studio");
  return v;
}

function StudioProvider({ familyId, children }: { familyId: string; children: ReactNode }) {
  const [students, setStudents] = useState<Student[]>([]);
  const [topics, setTopics] = useState<Topic[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    listStudents(familyId).then((list) => {
      setStudents(list);
      // Keep the public list of the picker current (ADR-029).
      void publishProfiles(familyId, list).catch(() => undefined);
    }, (e: Error) => setError(e.message));
    return watchAllTopics(familyId, setTopics, (e) => setError(e.message));
  }, [familyId]);
  const studentName = (id: string) => students.find((s) => s.id === id)?.displayName ?? id;
  const patchStudent = (id: string, patch: Partial<Student>) => setStudents((list) => list.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const [picked, setPicked] = useState(() => {
    try {
      return sessionStorage.getItem("sk.studioChild") ?? "";
    } catch {
      return "";
    }
  });
  const childId = students.some((s) => s.id === picked) ? picked : students[0]?.id ?? "";
  const setChildId = (id: string) => {
    setPicked(id);
    try {
      sessionStorage.setItem("sk.studioChild", id);
    } catch {
      /* storage unavailable */
    }
  };
  return <Ctx.Provider value={{ familyId, students, patchStudent, topics, error, studentName, childId, setChildId }}>{children}</Ctx.Provider>;
}

export function Studio({ familyId }: { familyId: string }) {
  return (
    <StudioProvider familyId={familyId}>
      <div className="studio">
        <header className="appbar">
          <div className="appbar-inner">
            <Link to="/" className="brand" aria-label="Studijní koutek – hlavní stránka"><span className="brand-logo" aria-hidden="true">📚</span><span className="brand-name">Studijní koutek</span></Link>
            <nav className="pill-nav studio-nav" aria-label="Rodičovské studio">
              <NavLink to="/" end className="pill">🏠 Přehled</NavLink>
              <NavLink to="/ucivo" className="pill">📚 Učivo</NavLink>
              <NavLink to="/import" className="pill">📥 Import</NavLink>
              <NavLink to="/mapa" className="pill">🗺️ Mapa znalostí</NavLink>
              <NavLink to="/aktivity" className="pill">🎲 Hry</NavLink>
              <NavLink to="/matematika" className="pill">🧮 Matematika</NavLink>
              <NavLink to="/navyky" className="pill">🎹 Návyky</NavLink>
              <NavLink to="/vysledky" className="pill">🏆 Výsledky</NavLink>
              <NavLink to="/znamky" className="pill">📊 Známky</NavLink>
              <NavLink to="/nastaveni" className="pill">⚙️ Nastavení</NavLink>
            </nav>
            <AccountBar current="parent" label="Rodič" icon="🛡️" role="Admin" />
          </div>
        </header>
        <Routes>
          <Route path="/ucivo" element={<TopicsPage />} />
          <Route path="/ucivo/:topicId" element={<TopicDetail />} />
          <Route path="/import" element={<ImportPage />} />
          <Route path="/mapa" element={<KnowledgeMap />} />
          <Route path="/dovednosti" element={<SkillsBackfill />} />
          <Route path="/aktivity" element={<ActivitiesStudio />} />
          <Route path="/aktivity/nahled/:studentId/:topicId/:gameId" element={<GamePreview />} />
          <Route path="/matematika" element={<MathStudio />} />
          <Route path="/navyky" element={<HabitsStudio />} />
          <Route path="/vysledky" element={<ResultsPage />} />
          <Route path="/znamky" element={<GradesPage />} />
          <Route path="/nastaveni" element={<SettingsPage />} />
          <Route path="/" element={<Overview />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </StudioProvider>
  );
}

export const STATUS_LABEL: Record<string, string> = { draft: "Ke schválení", approved: "Schváleno", archived: "Archiv" };

export function formatDate(value: unknown): string {
  const d =
    value && typeof value === "object" && "toDate" in value
      ? (value as { toDate: () => Date }).toDate()
      : typeof value === "string"
        ? new Date(value.length === 10 ? `${value}T12:00:00` : value)
        : null;
  if (!d || Number.isNaN(d.getTime())) return "";
  return `${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()}`;
}

export function formatDateTime(value: unknown): string {
  const d = value && typeof value === "object" && "toDate" in value ? (value as { toDate: () => Date }).toDate() : null;
  if (!d) return "";
  return `${formatDate(value)} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** Same child tabs in Výsledky and Známky. */
export function ChildTabs() {
  const { students, childId, setChildId } = useStudio();
  if (students.length < 2) return null;
  return (
    <div className="seg-tabs" role="tablist" aria-label="Dítě">
      {students.map((s) => (
        <button key={s.id} role="tab" aria-selected={childId === s.id} className={childId === s.id ? "on" : ""} onClick={() => setChildId(s.id)}>
          {s.avatar ?? "🙂"} {s.displayName}
        </button>
      ))}
    </div>
  );
}
