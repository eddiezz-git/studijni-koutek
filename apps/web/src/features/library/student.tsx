import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { getStudent, watchStudentTopics, type Student, type Topic } from "../../data/repo";
import { skinOf, type Skin } from "../../ui/skin";

function readSkin(id: string): string | null {
  try {
    return localStorage.getItem(`sk.skin.${id}`);
  } catch {
    return null;
  }
}
function writeSkin(id: string, skin: Skin): void {
  try {
    localStorage.setItem(`sk.skin.${id}`, skin);
  } catch {
    /* private mode */
  }
}
import { loadDevice } from "../../device";

interface StudentCtx {
  familyId: string;
  studentId: string;
  profile: Student | null;
  /** Younger child: bigger UI, read-aloud first, stars per correct answer. */
  young: boolean;
  /** Update the loaded profile after the child's own change (guide). */
  patchProfile: (patch: Partial<Student>) => void;
  /** Look of the child pages (ADR-018). */
  skin: Skin;
  displayName: string;
  avatar: string;
  topics: Topic[] | null;
  topicsFromCache: boolean;
  error: string;
}

const Ctx = createContext<StudentCtx | null>(null);

export function StudentProvider({ familyId, studentId, children }: { familyId: string; studentId: string; children: ReactNode }) {
  const [profile, setProfile] = useState<Student | null>(null);
  const [topics, setTopics] = useState<Topic[] | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [error, setError] = useState("");

  // Parent pressed "Procvičit" in the studio: open that practice once the child is signed in (ADR-026).
  useEffect(() => {
    try {
      const v = sessionStorage.getItem("sk.afterSwitch");
      if (!v) return;
      const p = JSON.parse(v) as { studentId: string; path: string };
      sessionStorage.removeItem("sk.afterSwitch");
      if (p.studentId === studentId) location.hash = `#${p.path}`;
    } catch { /* ignore */ }
  }, [studentId]);
  useEffect(() => {
    getStudent(familyId, studentId).then(setProfile, () => setProfile(null));
    return watchStudentTopics(
      familyId,
      studentId,
      (t, cache) => {
        setTopics(t);
        setFromCache(cache);
      },
      (e) => setError(e.message),
    );
  }, [familyId, studentId]);

  const local = loadDevice()?.profiles.find((p) => p.studentId === studentId);
  const young = profile ? profile.rewardMode === "per-correct" : (local?.grade ?? 9) <= 2;
  // Remembered per child so the theme shows before the profile loads.
  const skin = skinOf(profile ? profile.theme : readSkin(studentId));
  useEffect(() => {
    if (profile) writeSkin(studentId, skinOf(profile.theme));
    document.documentElement.dataset.skin = skin;
    return () => {
      delete document.documentElement.dataset.skin;
    };
  }, [skin, profile, studentId]);
  useEffect(() => {
    document.documentElement.dataset.age = young ? "young" : "older";
    return () => {
      delete document.documentElement.dataset.age;
    };
  }, [young]);

  return (
    <Ctx.Provider
      value={{
        familyId,
        studentId,
        profile,
        young,
        patchProfile: (patch) => setProfile((p) => (p ? { ...p, ...patch } : p)),
        skin,
        displayName: profile?.displayName ?? local?.displayName ?? "",
        avatar: profile?.avatar ?? local?.avatar ?? "🦊",
        topics,
        topicsFromCache: fromCache,
        error,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useStudent(): StudentCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStudent outside StudentProvider");
  return v;
}

export const SUBJECT_LABELS: Record<string, string> = {
  matematika: "Matematika",
  "cesky-jazyk": "Český jazyk",
  cestina: "Český jazyk",
  prvouka: "Prvouka",
  prirodoveda: "Přírodověda",
  vlastiveda: "Vlastivěda",
  anglictina: "Angličtina",
  "anglicky-jazyk": "Angličtina",
  "hudebni-vychova": "Hudební výchova",
  "vytvarna-vychova": "Výtvarná výchova",
  "telesna-vychova": "Tělesná výchova",
  "pracovni-cinnosti": "Pracovní činnosti",
  informatika: "Informatika",
  "osobnostni-a-socialni-vychova": "Osobnostní a sociální výchova",
  "anglictina-navic": "Angličtina navíc",
};

export const subjectLabel = (s: string) => SUBJECT_LABELS[s] ?? s.replace(/-/g, " ");
