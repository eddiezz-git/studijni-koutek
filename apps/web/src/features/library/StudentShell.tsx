import type { ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { AccountBar } from "../../ui/AccountSwitcher";
import { useStudent } from "./student";

/** App header for a child: brand, main navigation, profile and sign-out. */
export function StudentShell({ children, attempts }: { children: ReactNode; attempts?: number }) {
  const { displayName, avatar, young, studentId, profile } = useStudent();
  return (
    <>
      <header className="appbar">
        <div className="appbar-inner">
          <Link to="/" className="brand" aria-label="Studijní koutek – hlavní stránka"><span className="brand-logo" aria-hidden="true">📚</span><span className="brand-name">Studijní koutek</span></Link>
          {!young && (
            <nav className="pill-nav" aria-label="Hlavní nabídka">
              <NavLink to="/" end className="pill">📖 Učení a kvízy</NavLink>
              <NavLink to="/zahrada" className="pill">🌳 Zahrada</NavLink>
              <NavLink to="/rozcvicka" className="pill">🧮 Rozcvička</NavLink>
              <NavLink to="/vysledky" className="pill">🏆 Výsledky{attempts ? <span className="count">{attempts}</span> : null}</NavLink>
              {profile?.showGrades && <NavLink to="/znamky" className="pill">📊 Moje známky</NavLink>}
            </nav>
          )}
          <AccountBar current={studentId} label={displayName} icon={avatar} role="Žák" />
        </div>
      </header>
      {children}
    </>
  );
}
