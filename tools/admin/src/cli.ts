#!/usr/bin/env -S npx tsx
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { FieldValue } from "firebase-admin/firestore";
import { exportFamily, importBackup, parseBackup } from "./backup.js";
import { init, projectId, studentEmail, usingEmulator } from "./firebase.js";
import { askChildPassword, askPassword, confirm } from "./prompt.js";

const HELP = `Studijní koutek – správa (běží jen lokálně, Admin SDK)

Použití: npm run admin -- <příkaz> [volby]

  family:init   --family <id> --name <název>
  parent:add    --family <id> --email <e-mail>          (heslo se zadá skrytě)
  parent:password --email <e-mail>                      (nové heslo rodiče)
  student:add   --family <id> --student <id> --name <jméno> --grade <ročník> --mode <percent|per-correct>
                                                        (heslo dítěte se zadá skrytě)
  student:password --family <id> --student <id>         (nové heslo dítěte; staré jméno student:pin)
  members       --family <id>
  backup        --family <id> --out <soubor.json>
  restore       --file <soubor.json> [--overwrite]
  usage         --family <id>

Prostředí:
  GOOGLE_APPLICATION_CREDENTIALS  cesta ke klíči servisního účtu (MIMO repozitář)
  FIREBASE_PROJECT_ID             jinak .firebaserc
  FIRESTORE_EMULATOR_HOST / FIREBASE_AUTH_EMULATOR_HOST  práce s emulátorem
`;

const ID = /^[a-z0-9][a-z0-9-]{1,39}$/;

function need(value: string | undefined, name: string, pattern?: RegExp): string {
  if (!value) throw new Error(`Chybí volba --${name}.`);
  if (pattern && !pattern.test(value)) throw new Error(`Neplatná hodnota --${name}: povolena malá písmena bez diakritiky, číslice a pomlčka.`);
  return value;
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (!command || command === "help" || command === "--help") {
    console.log(HELP);
    return;
  }
  const { values: v } = parseArgs({
    args: rest,
    options: {
      family: { type: "string" },
      student: { type: "string" },
      name: { type: "string" },
      grade: { type: "string" },
      mode: { type: "string" },
      email: { type: "string" },
      out: { type: "string" },
      file: { type: "string" },
      overwrite: { type: "boolean", default: false },
    },
  });

  console.log(`Projekt: ${projectId()}${usingEmulator() ? " (EMULÁTOR)" : ""}`);
  const { db, auth } = init();

  switch (command) {
    case "family:init": {
      const family = need(v.family, "family", ID);
      const ref = db.doc(`families/${family}`);
      if ((await ref.get()).exists) throw new Error(`Rodina ${family} už existuje.`);
      await ref.set({ name: need(v.name, "name"), subjects: [], createdAt: FieldValue.serverTimestamp() });
      console.log(`Rodina ${family} založena.`);
      break;
    }

    case "parent:password": {
      const email = need(v.email, "email");
      const user = await auth.getUserByEmail(email);
      const password = await askPassword();
      await auth.updateUser(user.uid, { password });
      await auth.revokeRefreshTokens(user.uid);
      console.log("Heslo rodiče změněno. Na ostatních zařízeních se přihlas novým heslem.");
      break;
    }

    case "parent:add": {
      const family = need(v.family, "family", ID);
      const email = need(v.email, "email");
      const password = await askPassword();
      const user = await auth.createUser({ email, password, emailVerified: false });
      await auth.setCustomUserClaims(user.uid, { role: "parent", familyId: family });
      await db.doc(`families/${family}/members/${user.uid}`).set({ role: "parent", email, createdAt: FieldValue.serverTimestamp() });
      console.log(`Rodič ${email} přidán (uid ${user.uid}).`);
      break;
    }

    case "student:add": {
      const family = need(v.family, "family", ID);
      const student = need(v.student, "student", ID);
      const name = need(v.name, "name");
      const grade = Number(need(v.grade, "grade"));
      if (!Number.isInteger(grade) || grade < 1 || grade > 13) throw new Error("Ročník musí být celé číslo 1–13.");
      const mode = need(v.mode, "mode");
      if (mode !== "percent" && mode !== "per-correct") throw new Error("--mode musí být percent nebo per-correct.");
      if (!(await db.doc(`families/${family}`).get()).exists) throw new Error(`Rodina ${family} neexistuje.`);
      const password = await askChildPassword();
      const user = await auth.createUser({ email: studentEmail(family, student), password, displayName: name });
      await auth.setCustomUserClaims(user.uid, { role: "student", familyId: family, studentId: student });
      const quiz = mode === "per-correct" ? { min: 5, max: 8 } : { min: 10, max: 15 };
      await db.doc(`families/${family}/students/${student}`).set({
        displayName: name,
        grade,
        rewardMode: mode,
        quiz,
        createdAt: FieldValue.serverTimestamp(),
      });
      await db.doc(`families/${family}/members/${user.uid}`).set({ role: "student", studentId: student, createdAt: FieldValue.serverTimestamp() });
      console.log(`Dítě ${name} (${student}) přidáno.`);
      break;
    }

    case "student:password":
    case "student:pin": {
      const family = need(v.family, "family", ID);
      const student = need(v.student, "student", ID);
      const user = await auth.getUserByEmail(studentEmail(family, student));
      const password = await askChildPassword();
      await auth.updateUser(user.uid, { password });
      await auth.revokeRefreshTokens(user.uid);
      // Password-free switching by the parent keeps working (ADR-025).
      await db.doc(`families/${family}/secrets/childKeys`).set({ keys: { [student]: password } }, { merge: true });
      console.log("Heslo změněno. Dítě se musí na svých zařízeních znovu přihlásit; rodič přepíná dál bez hesla.");
      break;
    }

    case "members": {
      const family = need(v.family, "family", ID);
      const snap = await db.collection(`families/${family}/members`).get();
      for (const d of snap.docs) {
        const m = d.data();
        console.log(`${d.id}  ${m.role}  ${m.studentId ?? m.email ?? ""}`);
      }
      break;
    }

    case "backup": {
      const family = need(v.family, "family", ID);
      const out = need(v.out, "out");
      const backup = await exportFamily(db, family);
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, JSON.stringify(backup, null, 2), "utf8");
      console.log(`Záloha: ${backup.documents.length} dokumentů → ${out}`);
      console.log("Ukládej zálohy mimo repozitář; obsahují údaje dětí.");
      break;
    }

    case "restore": {
      const file = need(v.file, "file");
      const backup = parseBackup(JSON.parse(readFileSync(file, "utf8")));
      const exists = (await db.doc(`families/${backup.familyId}`).get()).exists;
      if (exists && !v.overwrite) throw new Error(`Rodina ${backup.familyId} existuje. Pro přepsání přidej --overwrite.`);
      const ok = await confirm(`Obnovit ${backup.documents.length} dokumentů rodiny ${backup.familyId} ze zálohy ${backup.exportedAt}?`);
      if (!ok) return console.log("Zrušeno.");
      const n = await importBackup(db, backup);
      console.log(`Obnoveno ${n} dokumentů. Účty (Authentication) se ze zálohy neobnovují.`);
      break;
    }

    case "usage": {
      const family = need(v.family, "family", ID);
      const backup = await exportFamily(db, family);
      const byCollection = new Map<string, number>();
      for (const d of backup.documents) {
        const parts = d.path.split("/");
        const key = parts.length > 2 ? parts.filter((_, i) => i % 2 === 0).slice(1).join("/") : "families";
        byCollection.set(key, (byCollection.get(key) ?? 0) + 1);
      }
      const bytes = Buffer.byteLength(JSON.stringify(backup.documents));
      for (const [k, n] of [...byCollection].sort()) console.log(`${k.padEnd(28)} ${n}`);
      console.log(`Celkem ${backup.documents.length} dokumentů, cca ${(bytes / 1024 / 1024).toFixed(2)} MB (limit Spark 1 GiB).`);
      console.log(`Tento přehled spotřeboval ${backup.documents.length} čtení z denní kvóty 50 000.`);
      break;
    }

    default:
      throw new Error(`Neznámý příkaz: ${command}\n\n${HELP}`);
  }
}

main().then(
  () => process.exit(0),
  (e: unknown) => {
    console.error(`Chyba: ${(e as Error).message}`);
    process.exit(1);
  },
);
