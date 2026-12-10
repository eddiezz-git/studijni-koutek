import type { DocumentReference, Firestore } from "firebase-admin/firestore";
import { GeoPoint, Timestamp } from "firebase-admin/firestore";

export const BACKUP_SCHEMA = "rsp.backup";
export const BACKUP_VERSION = 1;

export interface BackupDoc {
  path: string;
  data: unknown;
}

export interface Backup {
  schema: typeof BACKUP_SCHEMA;
  schemaVersion: number;
  exportedAt: string;
  familyId: string;
  documents: BackupDoc[];
}

/** Firestore value -> plain JSON. Timestamps become {"__ts": ISO}. */
export function encode(value: unknown): unknown {
  if (value instanceof Timestamp) return { __ts: value.toDate().toISOString() };
  if (value instanceof GeoPoint) return { __geo: [value.latitude, value.longitude] };
  if (Array.isArray(value)) return value.map(encode);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, encode(v)]));
  }
  return value;
}

export function decode(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(decode);
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    if (typeof obj.__ts === "string" && Object.keys(obj).length === 1) return Timestamp.fromDate(new Date(obj.__ts));
    if (Array.isArray(obj.__geo) && Object.keys(obj).length === 1) return new GeoPoint(obj.__geo[0] as number, obj.__geo[1] as number);
    return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, decode(v)]));
  }
  return value;
}

async function walk(ref: DocumentReference, out: BackupDoc[]) {
  const snap = await ref.get();
  if (snap.exists) out.push({ path: ref.path, data: encode(snap.data()) });
  for (const col of await ref.listCollections()) {
    for (const child of await col.listDocuments()) await walk(child, out);
  }
}

export async function exportFamily(db: Firestore, familyId: string): Promise<Backup> {
  const documents: BackupDoc[] = [];
  await walk(db.doc(`families/${familyId}`), documents);
  return { schema: BACKUP_SCHEMA, schemaVersion: BACKUP_VERSION, exportedAt: new Date().toISOString(), familyId, documents };
}

export function parseBackup(raw: unknown): Backup {
  const b = raw as Partial<Backup>;
  if (b?.schema !== BACKUP_SCHEMA) throw new Error(`Soubor není záloha ${BACKUP_SCHEMA}.`);
  if (b.schemaVersion !== BACKUP_VERSION) throw new Error(`Nepodporovaná verze zálohy: ${b.schemaVersion}.`);
  if (typeof b.familyId !== "string" || !Array.isArray(b.documents)) throw new Error("Záloha je neúplná.");
  for (const d of b.documents) {
    if (typeof d?.path !== "string" || !d.path.startsWith(`families/${b.familyId}`)) {
      throw new Error(`Dokument mimo rodinu v záloze: ${String(d?.path)}`);
    }
  }
  return b as Backup;
}

export async function importBackup(db: Firestore, backup: Backup): Promise<number> {
  let batch = db.batch();
  let inBatch = 0;
  for (const d of backup.documents) {
    batch.set(db.doc(d.path), decode(d.data) as Record<string, unknown>);
    if (++inBatch === 400) {
      await batch.commit();
      batch = db.batch();
      inBatch = 0;
    }
  }
  if (inBatch) await batch.commit();
  return backup.documents.length;
}
