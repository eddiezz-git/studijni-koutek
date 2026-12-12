import { useState } from "react";
import { Link } from "react-router-dom";
import { rememberedParentEmail } from "../../device";
import { authErrorText, useSession } from "../../session";

export function ParentLogin({ firstRun = false }: { firstRun?: boolean }) {
  const { signInParent } = useSession();
  const [email, setEmail] = useState(() => rememberedParentEmail());
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <main className="page narrow">
      <div className="center-text">
        <div className="avatar big parent-avatar" aria-hidden="true">🛡️</div>
        <h1>Rodič</h1>
        <p className="muted">Rodičovské studio: učivo, import a výsledky dětí</p>
      </div>
      {firstRun && <p className="muted">Toto zařízení ještě není nastavené. Přihlas se jako rodič a vyber, které děti ho budou používat.</p>}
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
        <label className="field">
          <span>E-mail rodiče</span>
          <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="field">
          <span>Heslo</span>
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn primary" disabled={busy}>Přihlásit</button>
      </form>
      {!firstRun && <p><Link to="/">← Zpět na výběr profilu</Link></p>}
    </main>
  );
}
