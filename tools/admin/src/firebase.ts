import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

/** Project id: FIREBASE_PROJECT_ID, otherwise the default from .firebaserc. */
export function projectId(): string {
  if (process.env.FIREBASE_PROJECT_ID) return process.env.FIREBASE_PROJECT_ID;
  const rc = resolve(import.meta.dirname, "../../../.firebaserc");
  if (existsSync(rc)) {
    const id = JSON.parse(readFileSync(rc, "utf8"))?.projects?.default;
    if (typeof id === "string") return id;
  }
  throw new Error("Neznámé ID projektu: nastav FIREBASE_PROJECT_ID nebo .firebaserc.");
}

export function usingEmulator(): boolean {
  return Boolean(process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST);
}

export function init() {
  if (!getApps().length) {
    if (!usingEmulator() && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      throw new Error(
        "Chybí servisní klíč. Nastav GOOGLE_APPLICATION_CREDENTIALS na cestu k JSON klíči uloženému MIMO repozitář.",
      );
    }
    initializeApp(usingEmulator() ? { projectId: projectId() } : { credential: applicationDefault(), projectId: projectId() });
  }
  return { db: getFirestore(), auth: getAuth() };
}

/** Technical sign-in e-mail of a child account; never receives mail. */
export function studentEmail(familyId: string, studentId: string): string {
  return `${studentId}--${familyId}@deti.studijni-koutek.invalid`;
}
