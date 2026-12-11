import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from "firebase/auth";
import { useState } from "react";
import { CHILD_PASSWORD_MIN } from "@sk/schema";
import type { Student } from "../../data/repo";
import { auth } from "../../firebase";

const PARENT_MIN = 12;

/** Parent changes own password here; child passwords need the admin CLI (Admin SDK). */
export function PasswordsSection({ familyId, students }: { familyId: string; students: Student[] }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState("");

  const change = async () => {
    setMsg(null);
    if (next.length < PARENT_MIN) return setMsg({ ok: false, text: `Nové heslo musí mít alespoň ${PARENT_MIN} znaků.` });
    if (next !== again) return setMsg({ ok: false, text: "Nová hesla se neshodují." });
    const user = auth.currentUser;
    if (!user?.email) return setMsg({ ok: false, text: "Nejsi přihlášený." });
    setBusy(true);
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, current));
      await updatePassword(user, next);
      setCurrent("");
      setNext("");
      setAgain("");
      setMsg({ ok: true, text: "Heslo změněno. Na ostatních zařízeních se přihlas novým heslem." });
    } catch (e) {
      const code = (e as { code?: string }).code ?? "";
      setMsg({
        ok: false,
        text: code.includes("invalid-credential") || code.includes("wrong-password") ? "Současné heslo nesedí." : code.includes("too-many") ? "Příliš mnoho pokusů. Zkus to za chvíli." : "Heslo se nepodařilo změnit.",
      });
    } finally {
      setBusy(false);
    }
  };

  const command = (id: string) => `npm run admin -- student:password --family ${familyId} --student ${id}`;

  return (
    <section className="card stack">
      <h2>Hesla</h2>
      <h3 className="sub">Moje heslo (rodič)</h3>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          void change();
        }}
      >
        <input type="text" autoComplete="username" value={auth.currentUser?.email ?? ""} readOnly hidden />
        <label className="field"><span>Současné heslo</span><input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required /></label>
        <label className="field"><span>Nové heslo (min. {PARENT_MIN} znaků)</span><input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required /></label>
        <label className="field"><span>Nové heslo znovu</span><input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} required /></label>
        {msg && <p className={msg.ok ? "ok" : "error"}>{msg.text}</p>}
        <button className="btn primary" disabled={busy}>Změnit heslo</button>
      </form>

      <h3 className="sub">Hesla dětí</h3>
      <p className="muted">
        Heslo dítěte má alespoň {CHILD_PASSWORD_MIN} znaků a obsahuje písmena i číslice. Mění se v příkazovém řádku na tvém počítači
        (prohlížeč k tomu nemá oprávnění). V PowerShellu ve složce projektu nastav klíč a spusť příkaz:
      </p>
      <pre className="cmd">$env:GOOGLE_APPLICATION_CREDENTIALS = "C:\Users\eda\.secrets\studijni-koutek-admin.json"</pre>
      {students.map((s) => (
        <div key={s.id} className="cmd-row">
          <span className="cmd-name">{s.displayName}</span>
          <code className="cmd">{command(s.id)}</code>
          <button
            type="button"
            className="btn small"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(command(s.id));
                setCopied(s.id);
              } catch {
                setCopied("");
              }
            }}
          >
            {copied === s.id ? "Zkopírováno" : "Kopírovat"}
          </button>
        </div>
      ))}
    </section>
  );
}
