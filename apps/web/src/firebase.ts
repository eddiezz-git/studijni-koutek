import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, indexedDBLocalPersistence, initializeAuth } from "firebase/auth";
import {
  clearIndexedDbPersistence,
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  terminate,
} from "firebase/firestore";

const useEmulators = import.meta.env.VITE_USE_EMULATORS === "true";

const app = initializeApp(
  useEmulators
    ? { projectId: "demo-studijni-koutek", apiKey: "demo-key", authDomain: "localhost" }
    : {
        apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
        authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
        projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
        appId: import.meta.env.VITE_FIREBASE_APP_ID,
      },
);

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

/** Remove all locally cached family data (logout on a shared device). */
export async function wipeLocalData(): Promise<void> {
  await terminate(db);
  await clearIndexedDbPersistence(db);
}
