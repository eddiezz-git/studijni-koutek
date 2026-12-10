import { CURRENT_PACKAGE_VERSION, PACKAGE_SCHEMA } from "./package.js";

/**
 * Each migration lifts a raw package from version N to N + 1.
 * Add an entry here together with a new schema version and a test.
 */
type Migration = (raw: Record<string, unknown>) => Record<string, unknown>;
const MIGRATIONS: Record<number, Migration> = {};

export type MigrationResult =
  | { ok: true; data: Record<string, unknown>; fromVersion: number }
  | { ok: false; error: string };

export function migratePackage(raw: unknown): MigrationResult {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, error: "Soubor neobsahuje objekt JSON." };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.schema !== PACKAGE_SCHEMA) {
    return { ok: false, error: `Neznámý formát: očekáváno schema "${PACKAGE_SCHEMA}".` };
  }
  const version = obj.schemaVersion;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) {
    return { ok: false, error: "Chybí nebo je neplatná verze schématu (schemaVersion)." };
  }
  if (version > CURRENT_PACKAGE_VERSION) {
    return {
      ok: false,
      error: `Balíček má verzi ${version}, aplikace zná nejvýše ${CURRENT_PACKAGE_VERSION}. Aktualizuj aplikaci.`,
    };
  }
  let data = obj;
  for (let v = version; v < CURRENT_PACKAGE_VERSION; v++) {
    const step = MIGRATIONS[v];
    if (!step) return { ok: false, error: `Chybí migrace z verze ${v}.` };
    data = { ...step(data), schemaVersion: v + 1 };
  }
  return { ok: true, data, fromVersion: version };
}
