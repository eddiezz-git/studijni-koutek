import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { loadDevice, type DeviceProfile } from "../../device";
import { authErrorText, useSession } from "../../session";
import { useOnline } from "../../ui/OfflineBadge";

/** Choose who is going to learn; a parent card leads to the parent sign-in. */
export function ProfilePicker() {
  const device = loadDevice()!;
  const { studentId } = useParams();
  const navigate = useNavigate();
  const preselected = device.profiles.find((p) => p.studentId === studentId) ?? null;
  const [chosen, setChosen] = useState<DeviceProfile | null>(preselected);
  // The same component serves "/" and "/prihlasit/:id"; follow the address when it changes.
  useEffect(() => {
    if (preselected) setChosen(preselected);
  }, [studentId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (chosen) {
    return (
      <PasswordLogin
        familyId={device.familyId}
        profile={chosen}
        onBack={() => {
          setChosen(null);
          if (studentId) navigate("/", { replace: true });
        }}
      />
    );
  }

  return (
    <main className="page">
      <div className="brand center-brand"><span className="brand-logo" aria-hidden="true">📚</span><span>Studijní koutek</span></div>
      <h1 className="center-text">Kdo se bude učit?</h1>
      <div className="profiles">
        {device.profiles.map((p) => (
          <button key={p.studentId} className="profile-card" onClick={() => setChosen(p)}>
            <span className="avatar">{p.avatar}</span>
            <span className="name">{p.displayName}</span>
          </button>
        ))}
        <Link to="/rodic" className="profile-card parent">
          <span className="avatar">🛡️</span>
          <span className="name">Rodič</span>
          <span className="muted small">správa učiva</span>
        </Link>
      </div>
    </main>
  );
}

function PasswordLogin({ familyId, profile, onBack }: { familyId: string; profile: DeviceProfile; onBack: () => void }) {
  const { signInStudent } = useSession();
  const online = useOnline();
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <main className="page narrow center-text">
      <div className="avatar big">{profile.avatar}</div>
      <h1>Ahoj, {profile.displayName}!</h1>
      <form
        className="stack login-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!password) return;
          setBusy(true);
          setError("");
          try {
            await signInStudent(familyId, profile.studentId, password);
          } catch (err) {
            setError(authErrorText(err));
            setPassword("");
          } finally {
            setBusy(false);
          }
        }}
      >
        {/* Hidden user name lets password managers keep one entry per child. */}
        <input type="text" name="username" autoComplete="username" value={profile.displayName} readOnly hidden />
        <label className="field">
          <span>Napiš své heslo</span>
          <div className="password-row">
            <input
              type={show ? "text" : "password"}
              autoComplete="current-password"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-label="Heslo"
            />
            <button type="button" className="btn ghost eye" onClick={() => setShow(!show)} aria-label={show ? "Skrýt heslo" : "Ukázat heslo"} aria-pressed={show}>
              {show ? "🙈" : "👁️"}
            </button>
          </div>
        </label>
        {error && <p className="error">{error}</p>}
        {!online && <p className="muted">Pro přihlášení je potřeba internet.</p>}
        <button className="btn primary big" disabled={busy || !password}>Přihlásit</button>
        <p className="muted small center-text">Zapomněl/a jsi heslo? Řekni rodiči, nastaví ti nové.</p>
        <button type="button" className="btn ghost" onClick={onBack}>← Vybrat jiný profil</button>
      </form>
    </main>
  );
}
