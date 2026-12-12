import { useState } from "react";
import { AVATARS, forgetDevice, loadDevice, saveDevice, type DeviceProfile } from "../../device";
import { download, exportFamily } from "../../data/studio";
import { auth } from "../../firebase";
import { useSession } from "../../session";
import { ThemeSwitch } from "../../ui/ThemeSwitch";
import { PasswordsSection } from "./PasswordsSection";
import { SwitchKeysSection } from "./SwitchKeysSection";
import { useStudio } from "./Studio";

export function SettingsPage() {
  const { signOutAll } = useSession();
  const { familyId, students: loaded, error: loadError } = useStudio();
  const students = loaded.length ? loaded : null;
  const [exporting, setExporting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(loadDevice()?.familyId === familyId ? loadDevice()!.profiles.map((p) => p.studentId) : []));
  const error = loadError;
  const [saved, setSaved] = useState(false);

  const save = () => {
    const profiles: DeviceProfile[] = (students ?? [])
      .filter((s) => selected.has(s.id))
      .map((s, i) => ({ studentId: s.id, displayName: s.displayName, grade: s.grade, avatar: s.avatar ?? AVATARS[i % AVATARS.length]! }));
    if (profiles.length) saveDevice({ familyId, profiles, parentEmail: auth.currentUser?.email ?? undefined });
    else forgetDevice();
    setSaved(true);
  };

  return (
    <main className="page narrow">
      <h1>Nastavení</h1>
      <section className="card stack">
        <h2>Toto zařízení</h2>
        <p className="muted">Vyber děti, které budou na tomto zařízení procvičovat. Uloží se jen jejich jména pro výběr profilu.</p>
        {error && <p className="error">{error}</p>}
        {!students && !error && <p className="muted">Načítám…</p>}
        {students?.map((s) => (
          <label key={s.id} className="check">
            <input
              type="checkbox"
              checked={selected.has(s.id)}
              onChange={(e) => {
                const next = new Set(selected);
                if (e.target.checked) next.add(s.id);
                else next.delete(s.id);
                setSelected(next);
                setSaved(false);
              }}
            />
            {s.displayName} ({s.grade}. třída)
          </label>
        ))}
        <button className="btn primary" onClick={save} disabled={!students}>Uložit nastavení zařízení</button>
        {saved && <p className="ok">Uloženo. Po odhlášení se zobrazí výběr profilu.</p>}
      </section>

      <PasswordsSection familyId={familyId} students={students ?? []} />
      <SwitchKeysSection familyId={familyId} students={students ?? []} />

      <section className="card stack">
        <h2>Záloha</h2>
        <p className="muted">Stáhne všechna data rodiny (učivo, výsledky, profily) do souboru JSON. Obsahuje údaje dětí: ukládej ho bezpečně.</p>
        <button
          className="btn"
          disabled={exporting || !students}
          onClick={async () => {
            setExporting(true);
            try {
              download(`studijni-koutek-zaloha-${new Date().toISOString().slice(0, 10)}.json`, await exportFamily(familyId, (students ?? []).map((s) => s.id)));
            } finally {
              setExporting(false);
            }
          }}
        >
          {exporting ? "Připravuji…" : "Stáhnout zálohu"}
        </button>
      </section>

      <section className="card stack">
        <h2>Vzhled</h2>
        <ThemeSwitch />
      </section>

      <button className="btn" onClick={() => signOutAll(true)}>Odhlásit a smazat data z tohoto zařízení</button>
    </main>
  );
}
