import { useEffect, useState } from "react";
import { AVATARS, forgetDevice, loadDevice, saveDevice, type DeviceProfile } from "../../device";
import { listStudents, type Student } from "../../data/repo";
import { useSession } from "../../session";
import { ThemeSwitch } from "../../ui/ThemeSwitch";

/** Parent screen of step 1c: device setup. The parent studio follows in step 1d. */
export function ParentHome({ familyId }: { familyId: string }) {
  const { signOutAll } = useSession();
  const [students, setStudents] = useState<Student[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(loadDevice()?.familyId === familyId ? loadDevice()!.profiles.map((p) => p.studentId) : []));
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    listStudents(familyId).then(setStudents, (e: Error) => setError(e.message));
  }, [familyId]);

  const save = () => {
    const profiles: DeviceProfile[] = (students ?? [])
      .filter((s) => selected.has(s.id))
      .map((s, i) => ({ studentId: s.id, displayName: s.displayName, grade: s.grade, avatar: s.avatar ?? AVATARS[i % AVATARS.length]! }));
    if (profiles.length) saveDevice({ familyId, profiles });
    else forgetDevice();
    setSaved(true);
  };

  return (
    <main className="page narrow">
      <h1>Rodič</h1>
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

      <section className="card stack">
        <h2>Rodičovské studio</h2>
        <p className="muted">Import a schvalování učiva přibude v dalším kroku vývoje (1d).</p>
      </section>

      <section className="card stack">
        <h2>Vzhled</h2>
        <ThemeSwitch />
      </section>

      <button className="btn" onClick={() => signOutAll(true)}>Odhlásit a smazat data z tohoto zařízení</button>
    </main>
  );
}
