import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { useSession } from "../../session";
import { useStudent } from "./student";

/** App header for a child: brand, main navigation, profile and sign-out. */
export function StudentShell({ children, attempts }: { children: ReactNode; attempts?: number }) {
  const { displayName, avatar, young } = useStudent();
  const { signOutAll } = useSession();
  return (
    <>
      <header className="appbar">
        <div className="appbar-inner">
          <span className="brand"><span className="brand-logo" aria-hidden="true">📚</span><span className="brand-name">Studijní koutek</span></span>
          {!young && (
            <nav className="pill-nav" aria-label="Hlavní nabídka">
              <NavLink to="/" end className="pill">📖 Učení a kvízy</NavLink>
              <NavLink to="/vysledky" className="pill">🏆 Výsledky{attempts ? <span className="count">{attempts}</span> : null}</NavLink>
            </nav>
          )}
          <div className="appbar-user">
            <span className="user-pill"><span aria-hidden="true">{avatar}</span> {displayName}</span>
            <button className="btn small" onClick={() => signOutAll(false)}>Odhlásit se</button>
          </div>
        </div>
      </header>
      {children}
    </>
  );
}
