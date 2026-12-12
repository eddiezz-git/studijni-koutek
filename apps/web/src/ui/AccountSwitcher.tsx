import { useEffect, useRef, useState } from "react";
import { loadDevice, rememberedParentEmail } from "../device";
import { authErrorText, useSession } from "../session";
import { InstallDialog } from "./InstallButton";
import { Modal } from "./Modal";

/**
 * Account area of the header: current account with "Přepnout", sign-out and
 * "Do mobilu". Switching signs in the chosen account with its own password
 * (ADR-014); a wrong password leaves the current account signed in.
 */
export function AccountBar({ current, label, icon, role }: { current: string; label: string; icon: string; role: string }) {
  const { signOutAll } = useSession();
  const [open, setOpen] = useState(false);
  const [install, setInstall] = useState(false);
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menu.current?.open && !menu.current.contains(e.target as Node)) menu.current.open = false;
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  return (
    <div className="appbar-user">
      <span className="account-pill">
        <span aria-hidden="true">{icon}</span> <strong>{label}</strong> <span className="muted small role">({role})</span>
        <span className="sep" aria-hidden="true" />
        <button type="button" className="link-btn" onClick={() => setOpen(true)}>Přepnout profil</button>
      </span>
      <details className="more-menu" ref={menu}>
        <summary className="btn small" aria-label="Další volby">⋯</summary>
        <div className="menu" role="menu">
          <button role="menuitem" onClick={() => { if (menu.current) menu.current.open = false; setInstall(true); }}>📲 Do mobilu</button>
          <button role="menuitem" onClick={() => signOutAll(false)}>🚪 Odhlásit se</button>
        </div>
      </details>
      {open && <SwitchDialog current={current} onClose={() => setOpen(false)} />}
      {install && <InstallDialog onClose={() => setInstall(false)} />}
    </div>
  );
}

interface Option {
  id: string;
  icon: string;
  name: string;
  role: string;
  desc: string;
}

function SwitchDialog({ current, onClose }: { current: string; onClose: () => void }) {
  const { signInStudent, signInParent, signOutAll, session, childKept, switchToChild } = useSession();
  const device = loadDevice();
  const options: Option[] = [
    ...(device?.profiles ?? []).map((p) => ({ id: p.studentId, icon: p.avatar, name: p.displayName, role: "Žák", desc: "Učení, kartičky, kvízy a přehled vlastních výsledků" })),
    { id: "parent", icon: "🛡️", name: "Rodič", role: "Admin", desc: "Plný přístup a rodičovské studio pro učivo a výsledky" },
  ];
  const [chosen, setChosen] = useState(options.find((o) => o.id !== current)?.id ?? options[0]!.id);
  const known = rememberedParentEmail();
  const [email, setEmail] = useState(known);
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const needEmail = chosen === "parent" && !known;
  // A signed-in parent switches to a child kept on this device without the child's password (ADR-025).
  const [kept, setKept] = useState(false);
  useEffect(() => {
    let live = true;
    setKept(false);
    if (session.kind === "parent" && chosen !== "parent") void childKept(chosen).then((k) => live && setKept(k));
    return () => { live = false; };
  }, [chosen, session.kind]); // eslint-disable-line react-hooks/exhaustive-deps
  const noPassword = kept && chosen !== "parent";

  const submit = async () => {
    if (noPassword) {
      setBusy(true);
      if (await switchToChild(chosen)) { location.hash = "#/"; onClose(); return; }
      setKept(false); setBusy(false);
      setError("Přihlášení dítěte vypršelo. Zadej jednou jeho heslo.");
      return;
    }
    if (!password || (chosen === "parent" && !email.trim())) return;
    setBusy(true);
    setError("");
    try {
      if (chosen === "parent") await signInParent(email.trim(), password);
      else if (device) await signInStudent(device.familyId, chosen, password);
      location.hash = "#/";
      onClose();
    } catch (e) {
      setError(authErrorText(e));
      setPassword("");
      setBusy(false);
    }
  };

  return (
    <Modal
      eyebrow="Přihlášení uživatele"
      title="Kdo se právě učí nebo spravuje učivo?"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={() => signOutAll(false)}>Odhlásit se</button>
          <button type="submit" form="switch-form" className="btn primary" disabled={busy || (!password && !noPassword)}>{noPassword ? "Přepnout" : "Přihlásit se"}</button>
        </>
      }
    >
      <form
        id="switch-form"
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <fieldset className="account-options">
          <legend>Vyber účet:</legend>
          {options.map((o) => (
            <label key={o.id} className={`account-option ${chosen === o.id ? "on" : ""}`}>
              <input
                type="radio"
                name="account"
                value={o.id}
                checked={chosen === o.id}
                onChange={() => {
                  setChosen(o.id);
                  setError("");
                  setPassword("");
                }}
              />
              <span>
                <span className="opt-name"><span aria-hidden="true">{o.icon}</span> {o.name} ({o.role}){o.id === current && <span className="tag-now">teď přihlášen</span>}</span>
                <span className="opt-desc">{o.desc}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {needEmail && (
          <label className="field">
            <span>E-mail rodiče</span>
            <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
        )}
        {!needEmail && <input type="text" name="username" autoComplete="username" value={chosen === "parent" ? email : options.find((o) => o.id === chosen)?.name ?? ""} readOnly hidden />}
        {noPassword ? (
          <p className="muted">Dítě je na tomto zařízení přihlášené. Přepnutí nevyžaduje heslo. Zpět do rodičovského účtu se přihlásíš svým heslem.</p>
        ) : (
        <label className="field">
          <span>Heslo</span>
          <span className="muted small">Zadej heslo pro vybraný účet.</span>
          <div className="password-row">
            <input
              type={show ? "text" : "password"}
              autoComplete="current-password"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-label="Heslo"
              autoFocus
            />
            <button type="button" className="btn" onClick={() => setShow(!show)} aria-pressed={show}>{show ? "Skrýt" : "Zobrazit"}</button>
          </div>
        </label>
        )}
        {session.kind === "parent" && chosen !== "parent" && !noPassword && <p className="muted small">Po prvním přihlášení si ho zařízení zapamatuje a příště heslo nebude potřeba.</p>}
        {error && <p className="error">{error}</p>}
      </form>
    </Modal>
  );
}
