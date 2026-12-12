// Parent saves each child's password once; then switching to the child needs no password on any device (ADR-025).
import { useEffect, useState } from "react";
import { signInWithEmailAndPassword } from "firebase/auth";
import { studentEmail } from "@sk/schema";
import { keeperAuth } from "../../firebase";
import { getChildKeys, setChildKey } from "../../data/switchKeys";
import { authErrorText } from "../../session";

export function SwitchKeysSection({ familyId, students }: { familyId: string; students: { id: string; displayName: string }[] }) {
  const [keys, setKeys] = useState<Record<string, string>>({});
  const [input, setInput] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<Record<string, string>>({});
  useEffect(() => { getChildKeys(familyId).then(setKeys); }, [familyId]);
  const save = async (id: string) => {
    const pw = (input[id] ?? "").trim();
    if (!pw) return;
    try {
      // Check the password first (also keeps the child signed in on this device).
      await signInWithEmailAndPassword(keeperAuth(id), studentEmail(familyId, id), pw);
      await setChildKey(familyId, id, pw);
      setKeys({ ...keys, [id]: pw });
      setInput({ ...input, [id]: "" });
      setMsg({ ...msg, [id]: "Uloženo ✓" });
    } catch (e) {
      setMsg({ ...msg, [id]: authErrorText(e) });
    }
  };
  const remove = async (id: string) => {
    await setChildKey(familyId, id, null);
    const k = { ...keys }; delete k[id]; setKeys(k);
    setMsg({ ...msg, [id]: "Odebráno." });
  };
  return (
    <section className="card stack">
      <h2 className="section-title">Přepínání na dítě bez hesla</h2>
      <p className="muted small">Zadej jednou heslo každého dítěte. Pak se z rodičovského účtu přepneš na dítě bez hesla na kterémkoli zařízení. Hesla vidí jen rodičovský účet. Zpět do rodičovského účtu se vždy zadává tvoje heslo.</p>
      {students.map((s) => (
        <div key={s.id} className="row-tight wrap">
          <b style={{ minWidth: 90 }}>{s.displayName}</b>
          {keys[s.id] ? (
            <>
              <span className="good">✓ přepínání bez hesla zapnuto</span>
              <button className="link-btn small" onClick={() => void remove(s.id)}>Vypnout</button>
            </>
          ) : (
            <>
              <input type="password" autoComplete="off" placeholder="heslo dítěte" value={input[s.id] ?? ""} onChange={(e) => setInput({ ...input, [s.id]: e.target.value })} aria-label={`Heslo ${s.displayName}`} />
              <button className="btn small" disabled={!input[s.id]} onClick={() => void save(s.id)}>Uložit</button>
            </>
          )}
          {msg[s.id] && <span className="muted small">{msg[s.id]}</span>}
        </div>
      ))}
    </section>
  );
}
