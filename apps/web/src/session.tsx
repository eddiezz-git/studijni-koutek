import { onIdTokenChanged, signInWithEmailAndPassword, signOut, type User } from "firebase/auth";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { studentEmail } from "@sk/schema";
import { rememberParentEmail } from "./device";
import { auth, wipeLocalData } from "./firebase";

export type Session =
  | { kind: "loading" }
  | { kind: "signed-out" }
  | { kind: "parent"; user: User; familyId: string }
  | { kind: "student"; user: User; familyId: string; studentId: string }
  | { kind: "no-role"; user: User };

interface SessionApi {
  session: Session;
  signInStudent: (familyId: string, studentId: string, pin: string) => Promise<void>;
  signInParent: (email: string, password: string) => Promise<void>;
  /** Sign out; `wipe` also removes cached family data from this device. */
  signOutAll: (wipe: boolean) => Promise<void>;
}

const Ctx = createContext<SessionApi | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>({ kind: "loading" });
  const wiping = useRef(false);

  useEffect(
    () =>
      onIdTokenChanged(auth, async (user) => {
        if (wiping.current) return; // keep the loading screen until the reload
        if (!user) return setSession({ kind: "signed-out" });
        const { claims } = await user.getIdTokenResult();
        const familyId = typeof claims.familyId === "string" ? claims.familyId : "";
        if (claims.role === "parent" && familyId) {
          rememberParentEmail(user.email ?? "");
          setSession({ kind: "parent", user, familyId });
        }
        else if (claims.role === "student" && familyId && typeof claims.studentId === "string") {
          setSession({ kind: "student", user, familyId, studentId: claims.studentId });
        } else setSession({ kind: "no-role", user });
      }),
    [],
  );

  const api: SessionApi = {
    session,
    signInStudent: async (familyId, studentId, pin) => {
      await signInWithEmailAndPassword(auth, studentEmail(familyId, studentId), pin);
    },
    signInParent: async (email, password) => {
      await signInWithEmailAndPassword(auth, email, password);
    },
    signOutAll: async (wipe) => {
      if (wipe) {
        wiping.current = true;
        setSession({ kind: "loading" });
      }
      await signOut(auth);
      if (wipe) {
        await wipeLocalData();
        location.reload(); // Firestore must be re-created after terminate()
      }
    },
  };
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useSession(): SessionApi {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSession outside SessionProvider");
  return v;
}

export function authErrorText(e: unknown): string {
  const code = (e as { code?: string }).code ?? "";
  if (code.includes("wrong-password") || code.includes("invalid-credential") || code.includes("user-not-found")) return "Špatné heslo.";
  if (code.includes("too-many-requests")) return "Příliš mnoho pokusů. Zkus to za chvíli.";
  if (code.includes("invalid-email")) return "E-mail nemá správný tvar.";
  if (code.includes("network")) return "Bez připojení k internetu se nejde poprvé přihlásit.";
  return "Přihlášení se nepovedlo.";
}
