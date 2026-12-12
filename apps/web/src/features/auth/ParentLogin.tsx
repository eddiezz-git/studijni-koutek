import { useState } from "react";
import { Link } from "react-router-dom";
import { rememberedParentEmail } from "../../device";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "../../firebase";
import { authErrorText, useSession } from "../../session";

export function ParentLogin({ firstRun = false }: { firstRun?: boolean }) {
  const { signInParent } = useSession();
  const [email, setEmail] = useState(() => rememberedParentEmail());
  // A known parent e-mail is not asked again: only the password (ADR-025).
  const [editEmail, setEditEmail] = useState(() => !rememberedParentEmail());
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState("");

  const reset = async () => {
    setError("");
    setInfo("");
    if (!email.trim()) return setError("Napiš svůj e-mail a pak klikni na Zapomenuté heslo.");
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setInfo(`Poslali jsme odkaz na nastavení nového hesla na ${email.trim()}. Zkontroluj i spam. Nové heslo: aspoň 6 znaků, písmena i číslice.`);
    } catch (e) {
      setError(authErrorText(e));
    }
  };

  return (
    <main className="page narrow">
      <div className="center-text">
        <div className="avatar big parent-avatar" aria-hidden="true">{firstRun ? "📚" : "🛡️"}</div>
        <h1>{firstRun ? "Nastav Studijní koutek pro své dítě" : "Rodič"}</h1>
        <p className="muted">{firstRun ? "Přihlas se a vyber, které děti se na tomto zařízení budou učit." : "Přihlas se do rodičovského studia."}</p>
      </div>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            await signInParent(email.trim(), password);
          } catch (err) {
            setError(authErrorText(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        {editEmail ? (
          <label className="field">
            <span>E-mail rodiče</span>
            <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
        ) : (
          <p className="muted small">
            <input type="email" autoComplete="username" value={email} readOnly hidden />
            Účet: {email} · <button type="button" className="link-btn small" onClick={() => setEditEmail(true)}>Jiný e-mail</button>
          </p>
        )}
        <label className="field">
          <span>Heslo</span>
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus={!editEmail} aria-label="Heslo" />
        </label>
        {error && <p className="error">{error}</p>}
        {info && <p className="ok">{info}</p>}
        <button className="btn primary" disabled={busy}>Přihlásit</button>
        <button type="button" className="btn ghost small" onClick={reset}>Zapomenuté heslo</button>
      </form>
      {firstRun && <p className="center-text muted first-child">👋 Jsi tu poprvé? Popros rodiče, aby ti připravil přístup.</p>}
      {!firstRun && <p><Link to="/">← Zpět na výběr profilu</Link></p>}
    </main>
  );
}
