import { Navigate, Route, Routes } from "react-router-dom";
import { loadDevice } from "./device";
import { ParentLogin } from "./features/auth/ParentLogin";
import { ProfilePicker } from "./features/auth/ProfilePicker";
import { StudentHome } from "./features/library/StudentHome";
import { StudentResults } from "./features/library/StudentResults";
import { StudentGrades } from "./features/grades/StudentGrades";
import { StudentProvider } from "./features/library/student";
import { QuizPage } from "./features/quiz/QuizPage";
import { Studio } from "./features/studio/Studio";
import { TopicPage } from "./features/topic/TopicPage";
import { useSession } from "./session";
import { OfflineBadge } from "./ui/OfflineBadge";
import { Garden } from "./features/library/Garden";
import { MathHome } from "./features/math/MathHome";
import { MathSession } from "./features/math/MathSession";
import { MusicTreePage } from "./features/habits/MusicTree";
import { UpdatePrompt } from "./ui/UpdatePrompt";
import { GamePage } from "./features/games/GamePage";

export function App() {
  const { session, signOutAll } = useSession();

  let content;
  if (session.kind === "loading") {
    content = <div className="center muted">Načítám…</div>;
  } else if (session.kind === "signed-out") {
    content = (
      <Routes>
        <Route path="/rodic" element={<ParentLogin />} />
        <Route path="/prihlasit/:studentId" element={loadDevice() ? <ProfilePicker /> : <ParentLogin firstRun />} />
        <Route path="*" element={loadDevice() ? <ProfilePicker /> : <ParentLogin firstRun />} />
      </Routes>
    );
  } else if (session.kind === "parent") {
    content = <Studio familyId={session.familyId} />;
  } else if (session.kind === "student") {
    content = (
      <StudentProvider familyId={session.familyId} studentId={session.studentId}>
        <Routes>
          <Route path="/tema/:topicId" element={<TopicPage />} />
          <Route path="/tema/:topicId/kviz/:mode" element={<QuizPage />} />
          <Route path="/vysledky" element={<StudentResults />} />
          <Route path="/znamky" element={<StudentGrades />} />
          <Route path="/zahrada" element={<Garden />} />
          <Route path="/hra/:topicId/:gameId" element={<GamePage />} />
          <Route path="/rozcvicka" element={<MathHome />} />
          <Route path="/navyk/:habitId" element={<MusicTreePage />} />
          <Route path="/rozcvicka/trenink" element={<MathSession />} />
          <Route path="/" element={<StudentHome />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </StudentProvider>
    );
  } else {
    content = (
      <div className="center stack">
        <p>Tento účet nemá v aplikaci přidělenou roli.</p>
        <button className="btn" onClick={() => signOutAll(true)}>Odhlásit</button>
      </div>
    );
  }

  return (
    <>
      <OfflineBadge />
      <UpdatePrompt />
      {content}
    </>
  );
}
