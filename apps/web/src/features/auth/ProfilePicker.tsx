import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { loadDevice, type DeviceProfile } from "../../device";
import { authErrorText, useSession } from "../../session";
import { useOnline } from "../../ui/OfflineBadge";
import { vocative } from "../../ui/subjects";
import { assignCharacters, pickerOrder, type Character } from "./characters";
import { CharacterArt } from "./TreeArt";
import { Brand, ROWS_QUERY, TreeAuth, useMedia } from "./TreeScene";

/** Choose who is going to learn (ADR-027): children under the tree, the parent owl on the branch. */
export function ProfilePicker() {
  const device = loadDevice()!;
  const { studentId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const preselected = device.profiles.find((p) => p.studentId === studentId) ?? null;
  const [chosen, setChosen] = useState<DeviceProfile | null>(preselected);
  // Profile to focus when the picker comes back (from a sign-in screen).
  const [focusId, setFocusId] = useState<string | null>(() => ((location.state as { focus?: string } | null)?.focus ?? null));
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const rows = useMedia(ROWS_QUERY);
  const children = useMemo(() => pickerOrder(device.profiles), [device.profiles]);
  const characters = useMemo(() => assignCharacters(device.profiles), [device.profiles]);
  // The same component serves "/" and "/prihlasit/:id"; follow the address when it changes.
  useEffect(() => {
    if (preselected) setChosen(preselected);
  }, [studentId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!chosen && focusId) buttons.current.get(focusId)?.focus();
  }, [chosen, focusId]);

  if (chosen) {
    return (
      <PasswordLogin
        familyId={device.familyId}
        profile={chosen}
        character={characters.get(chosen.studentId) ?? null}
        onBack={() => {
          setFocusId(chosen.studentId);
          setChosen(null);
          if (studentId) navigate("/", { replace: true });
        }}
      />
    );
  }

  const list = rows || children.length > 2;
  const slot = (i: number) => (children.length === 1 ? "slot-single" : `slot-${i + 1}`);
  const ref = (id: string) => (el: HTMLButtonElement | null) => {
    if (el) buttons.current.set(id, el);
    else buttons.current.delete(id);
  };

  return (
    <div className={`tree-picker ${list ? "rows" : "stage"}`}>
      <main className="tree-stage">
        <Brand />
        <h1 className="tree-question">Kdo se dnes<br /> bude učit?</h1>
        <div className="tree-profiles">
          {children.map((p, i) => {
            const c: Character | null = characters.get(p.studentId) ?? null;
            return (
              <button key={p.studentId} ref={ref(p.studentId)} type="button" className={`tree-profile ${c ?? "emoji"} ${list ? "" : slot(i)}`} onClick={() => setChosen(p)}>
                <CharacterArt character={c} emoji={p.avatar} />
                <span className="tree-label">{p.displayName}</span>
              </button>
            );
          })}
          <button ref={ref("parent")} type="button" className="tree-profile owl" onClick={() => navigate("/rodic")}>
            <CharacterArt character="owl" />
            <span className="tree-label">Rodič</span>
          </button>
        </div>
      </main>
    </div>
  );
}

function PasswordLogin({ familyId, profile, character, onBack }: { familyId: string; profile: DeviceProfile; character: Character | null; onBack: () => void }) {
  const { signInStudent } = useSession();
  const online = useOnline();
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <TreeAuth character={character} emoji={profile.avatar}>
      <h1>Ahoj, {vocative(profile.displayName)}!</h1>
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
    </TreeAuth>
  );
}
