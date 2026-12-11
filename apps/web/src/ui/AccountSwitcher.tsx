import { useEffect, useRef } from "react";
import { loadDevice } from "../device";
import { useSession } from "../session";

/** Where the sign-in screen should continue after switching (signed-out routes in App.tsx). */
function switchTarget(target: string): string {
  return target === "parent" ? "#/rodic" : `#/prihlasit/${encodeURIComponent(target)}`;
}

/**
 * Account menu in the header: switch to another child of this device or to
 * the parent. Switching signs the current account out; the next account
 * always signs in with its own password (ADR-014).
 */
export function AccountSwitcher({ current, label, icon }: { current: string; label: string; icon: string }) {
  const { signOutAll } = useSession();
  const ref = useRef<HTMLDetailsElement>(null);
  const profiles = (loadDevice()?.profiles ?? []).filter((p) => p.studentId !== current);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false;
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  const go = async (target: string | null) => {
    if (ref.current) ref.current.open = false;
    await signOutAll(false);
    location.hash = target ? switchTarget(target) : "#/";
  };

  return (
    <details className="switcher" ref={ref}>
      <summary className="user-pill" aria-label={`Účet: ${label}. Přepnout účet`}>
        <span aria-hidden="true">{icon}</span> {label} <span className="caret" aria-hidden="true">▾</span>
      </summary>
      <div className="menu" role="menu">
        <p className="menu-title">Přepnout na</p>
        {profiles.map((p) => (
          <button key={p.studentId} role="menuitem" onClick={() => go(p.studentId)}>
            <span aria-hidden="true">{p.avatar}</span> {p.displayName}
          </button>
        ))}
        {current !== "parent" && (
          <button role="menuitem" onClick={() => go("parent")}>
            <span aria-hidden="true">🛡️</span> Rodič (admin)
          </button>
        )}
        <hr />
        <button role="menuitem" onClick={() => go(null)}>
          <span aria-hidden="true">🚪</span> Odhlásit se
        </button>
      </div>
    </details>
  );
}
