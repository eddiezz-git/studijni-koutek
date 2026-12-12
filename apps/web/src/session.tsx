import { onIdTokenChanged, signInWithEmailAndPassword, signOut, updateCurrentUser, type User } from "firebase/auth";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { studentEmail } from "@sk/schema";
import { auth, keeperAuth, wipeLocalData } from "./firebase";
import { loadDevice, rememberParentEmail } from "./device";
import { getChildKeys } from "./data/switchKeys";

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
  /** Is this child's sign-in kept on this device (switch without password)? */
  childKept: (studentId: string) => Promise<boolean>;
  /** Signed-in parent switches to a kept child; false = the password is needed. */
  switchToChild: (studentId: string) => Promise<boolean>;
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
      // Keep the child signed in on this device for password-free switching by the parent.
      void signInWithEmailAndPassword(keeperAuth(studentId), studentEmail(familyId, studentId), pin).catch(() => undefined);
    },
    childKept: async (studentId) => {
      const k = keeperAuth(studentId);
      await k.authStateReady();
      if (k.currentUser) return true;
      // A parent with the child's key saved in the family switches without a password on any device.
      return session.kind === "parent" && !!(await getChildKeys(session.familyId))[studentId];
    },
    switchToChild: async (studentId) => {
      if (session.kind !== "parent") return false;
      const k = keeperAuth(studentId);
      await k.authStateReady();
      if (!k.currentUser) {
        const key = (await getChildKeys(session.familyId))[studentId];
        if (!key) return false;
        try {
          await signInWithEmailAndPassword(k, studentEmail(session.familyId, studentId), key);
        } catch {
          return false;
        }
      }
      const u = k.currentUser;
      if (!u) return false;
      try {
        await u.getIdToken(true); // fails when the password was changed meanwhile
        await updateCurrentUser(auth, u);
        return true;
      } catch {
        // Expired (e.g. the password changed): try the saved key once more.
        await signOut(k).catch(() => undefined);
        const key = (await getChildKeys(session.familyId))[studentId];
        if (!key) return false;
        try {
          const cred = await signInWithEmailAndPassword(k, studentEmail(session.familyId, studentId), key);
          await updateCurrentUser(auth, cred.user);
          return true;
        } catch {
          return false;
        }
      }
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
        // Forget kept children too: the device is being handed over.
        for (const p of loadDevice()?.profiles ?? []) await signOut(keeperAuth(p.studentId)).catch(() => undefined);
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
