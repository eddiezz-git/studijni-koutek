import { Route, Routes } from "react-router-dom";
import { loadDevice } from "./device";
import { ParentLogin } from "./features/auth/ParentLogin";
import { ProfilePicker } from "./features/auth/ProfilePicker";
import { StudentHome } from "./features/library/StudentHome";
import { StudentProvider } from "./features/library/student";
import { ParentHome } from "./features/parent/ParentHome";
import { QuizPage } from "./features/quiz/QuizPage";
import { TopicPage } from "./features/topic/TopicPage";
import { useSession } from "./session";
import { OfflineBadge } from "./ui/OfflineBadge";
import { UpdatePrompt } from "./ui/UpdatePrompt";

export function App() {
  const { session, signOutAll } = useSession();

  let content;
  if (session.kind === "loading") {
    content = <div className="center muted">Načítám…</div>;
  } else if (session.kind === "signed-out") {
    content = (
      <Routes>
        <Route path="/rodic" element={<ParentLogin />} />
        <Route path="*" element={loadDevice() ? <ProfilePicker /> : <ParentLogin firstRun />} />
      </Routes>
    );
  } else if (session.kind === "parent") {
    content = <ParentHome familyId={session.familyId} />;
  } else if (session.kind === "student") {
    content = (
      <StudentProvider familyId={session.familyId} studentId={session.studentId}>
        <Routes>
          <Route path="/tema/:topicId" element={<TopicPage />} />
          <Route path="/tema/:topicId/kviz/:mode" element={<QuizPage />} />
          <Route path="*" element={<StudentHome />} />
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
