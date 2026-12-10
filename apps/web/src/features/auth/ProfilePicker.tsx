import { useState } from "react";
import { Link } from "react-router-dom";
import { loadDevice, type DeviceProfile } from "../../device";
import { authErrorText, useSession } from "../../session";
import { useOnline } from "../../ui/OfflineBadge";

export function ProfilePicker() {
  const device = loadDevice()!;
  const [chosen, setChosen] = useState<DeviceProfile | null>(device.profiles.length === 1 ? device.profiles[0]! : null);

  if (chosen) return <PinPad familyId={device.familyId} profile={chosen} onBack={device.profiles.length > 1 ? () => setChosen(null) : undefined} />;

  return (
    <main className="page">
      <h1 className="center-text">Kdo se bude učit?</h1>
      <div className="profiles">
        {device.profiles.map((p) => (
          <button key={p.studentId} className="profile-card" onClick={() => setChosen(p)}>
            <span className="avatar">{p.avatar}</span>
            <span className="name">{p.displayName}</span>
          </button>
        ))}
      </div>
      <p className="center-text"><Link to="/rodic" className="muted">Rodič</Link></p>
    </main>
  );
}

function PinPad({ familyId, profile, onBack }: { familyId: string; profile: DeviceProfile; onBack?: () => void }) {
  const { signInStudent } = useSession();
  const online = useOnline();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (value: string) => {
    setBusy(true);
    setError("");
    try {
      await signInStudent(familyId, profile.studentId, value);
    } catch (e) {
      setError(authErrorText(e));
      setPin("");
    } finally {
      setBusy(false);
    }
  };

  const press = (d: string) => {
    if (busy || pin.length >= 6) return;
    const next = pin + d;
    setPin(next);
    if (next.length === 6) void submit(next);
  };

  return (
    <main className="page narrow center-text">
      <div className="avatar big">{profile.avatar}</div>
      <h1>Ahoj, {profile.displayName}!</h1>
      <p className="muted">Zadej svůj PIN</p>
      <div className="pin-dots" aria-label={`Zadáno ${pin.length} ze 6 číslic`}>
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className={i < pin.length ? "dot on" : "dot"} />
        ))}
      </div>
      {error && <p className="error">{error}</p>}
      {!online && <p className="muted">Pro přihlášení je potřeba internet.</p>}
      <div className="pinpad">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button key={d} className="key" onClick={() => press(d)} disabled={busy}>{d}</button>
        ))}
        <button className="key ghost" onClick={() => setPin(pin.slice(0, -1))} aria-label="Smazat">⌫</button>
        <button className="key" onClick={() => press("0")} disabled={busy}>0</button>
        {onBack ? <button className="key ghost" onClick={onBack} aria-label="Zpět">↩</button> : <span />}
      </div>
    </main>
  );
}
