import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { NavLink, Route, Routes } from "react-router-dom";
import { listStudents, type Student, type Topic } from "../../data/repo";
import { watchAllTopics } from "../../data/studio";
import { ImportPage } from "./ImportPage";
import { Overview } from "./Overview";
import { ResultsPage } from "./ResultsPage";
import { SettingsPage } from "./SettingsPage";
import { TopicDetail } from "./TopicDetail";
import { TopicsPage } from "./TopicsPage";

interface StudioCtx {
  familyId: string;
  students: Student[];
  topics: Topic[] | null;
  error: string;
  studentName: (id: string) => string;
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
    listStudents(familyId).then(setStudents, (e: Error) => setError(e.message));
    return watchAllTopics(familyId, setTopics, (e) => setError(e.message));
  }, [familyId]);
  const studentName = (id: string) => students.find((s) => s.id === id)?.displayName ?? id;
  return <Ctx.Provider value={{ familyId, students, topics, error, studentName }}>{children}</Ctx.Provider>;
}

export function Studio({ familyId }: { familyId: string }) {
  return (
    <StudioProvider familyId={familyId}>
      <div className="studio">
        <nav className="studio-nav" aria-label="Rodičovské studio">
          <NavLink to="/" end>Přehled</NavLink>
          <NavLink to="/ucivo">Učivo</NavLink>
          <NavLink to="/import">Import</NavLink>
          <NavLink to="/vysledky">Výsledky</NavLink>
          <NavLink to="/nastaveni">Nastavení</NavLink>
        </nav>
        <Routes>
          <Route path="/ucivo" element={<TopicsPage />} />
          <Route path="/ucivo/:topicId" element={<TopicDetail />} />
          <Route path="/import" element={<ImportPage />} />
          <Route path="/vysledky" element={<ResultsPage />} />
          <Route path="/nastaveni" element={<SettingsPage />} />
          <Route path="*" element={<Overview />} />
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
