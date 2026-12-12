import { getApps, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, indexedDBLocalPersistence, initializeAuth, type Auth } from "firebase/auth";
import {
  clearIndexedDbPersistence,
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  terminate,
} from "firebase/firestore";

const useEmulators = import.meta.env.VITE_USE_EMULATORS === "true";

const config = useEmulators
  ? { projectId: "demo-studijni-koutek", apiKey: "demo-key", authDomain: "localhost" }
  : {
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      appId: import.meta.env.VITE_FIREBASE_APP_ID,
    };
const app = initializeApp(config);

// Sign-in survives app restarts (installed PWA, child's own device).
export const auth = (() => {
  try {
    return initializeAuth(app, { persistence: indexedDBLocalPersistence });
  } catch {
    return getAuth(app);
  }
})();

// Offline-first: Firestore keeps its own cache in IndexedDB and queues writes.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

if (useEmulators) {
  const host = location.hostname || "127.0.0.1";
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
}

export const usingEmulators = useEmulators;

/**
 * A separate Auth instance per child (ADR-025): it keeps that child's sign-in on this
 * device, so a signed-in parent can switch to the child without the child's password.
 * Only Auth runs there; data always goes through the main app.
 */
const keepers = new Map<string, Auth>();
export function keeperAuth(studentId: string): Auth {
  let a = keepers.get(studentId);
  if (a) return a;
  const name = `keep-${studentId}`;
  const kapp = getApps().find((x) => x.name === name) ?? initializeApp(config, name);
  try {
    a = initializeAuth(kapp, { persistence: indexedDBLocalPersistence });
    if (useEmulators) connectAuthEmulator(a, `http://${location.hostname || "127.0.0.1"}:9099`, { disableWarnings: true });
  } catch {
    a = getAuth(kapp);
  }
  keepers.set(studentId, a);
  return a;
}

/** Remove all locally cached family data (logout on a shared device). */
export async function wipeLocalData(): Promise<void> {
  await terminate(db);
  await clearIndexedDbPersistence(db);
}
