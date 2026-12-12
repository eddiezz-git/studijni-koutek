import type { ZodIssue } from "zod";
import { migratePackage } from "./migrate.js";
import { StudyPackageV1, type StudyPackage } from "./package.js";
import type { PackageTopic } from "./topic.js";

export interface ValidationMessage {
  /** Path in the package, e.g. "topics[0].questions[2].answer.correct". */
  path: string;
  message: string;
}

export type PackageValidationResult =
  | { ok: true; data: StudyPackage; warnings: ValidationMessage[]; migratedFrom: number }
  | { ok: false; errors: ValidationMessage[]; warnings: ValidationMessage[] };

function formatPath(path: (string | number)[]): string {
  return path.reduce<string>((acc, part) => {
    if (typeof part === "number") return `${acc}[${part}]`;
    return acc ? `${acc}.${part}` : part;
  }, "");
}

function fromZod(issues: ZodIssue[]): ValidationMessage[] {
  return issues.map((i) => ({ path: formatPath(i.path), message: i.message }));
}

/** Semantic checks that the schema alone cannot express. */
function checkTopic(topic: PackageTopic, t: number, errors: ValidationMessage[], warnings: ValidationMessage[]) {
  const base = `topics[${t}]`;
  const dup = (items: { id: string }[], kind: string, key: string) => {
    const seen = new Set<string>();
    items.forEach((item, i) => {
      if (seen.has(item.id)) errors.push({ path: `${base}.${key}[${i}].id`, message: `Duplicitní ID ${kind}: ${item.id}` });
      seen.add(item.id);
    });
  };
  dup(topic.notes, "výpisku", "notes");
  dup(topic.flashcards, "kartičky", "flashcards");
  dup(topic.questions, "otázky", "questions");
  dup(topic.skills, "dovednosti", "skills");

  // Skills (ADR-019): references inside the topic must exist; prerequisites may be elsewhere.
  const skillIds = new Set(topic.skills.map((s) => s.id));
  const qIds = new Set(topic.questions.map((q) => q.id));
  const checkSkill = (id: string | undefined, path: string) => {
    if (id && !skillIds.has(id)) errors.push({ path, message: `Dovednost „${id}“ není v seznamu skills.` });
  };
  topic.notes.forEach((n, i) => checkSkill(n.skillId, `${base}.notes[${i}].skillId`));
  topic.flashcards.forEach((c, i) => checkSkill(c.skillId, `${base}.flashcards[${i}].skillId`));
  topic.questions.forEach((q, i) => {
    checkSkill(q.skillId, `${base}.questions[${i}].skillId`);
    q.mistakes?.forEach((m, k) => {
      if (m.skillId && !skillIds.has(m.skillId)) warnings.push({ path: `${base}.questions[${i}].mistakes[${k}].skillId`, message: `Dovednost „${m.skillId}“ je mimo toto téma.` });
    });
    if (q.variantOf && !qIds.has(q.variantOf)) errors.push({ path: `${base}.questions[${i}].variantOf`, message: `Otázka „${q.variantOf}“ neexistuje.` });
    if (q.variantOf === q.id) errors.push({ path: `${base}.questions[${i}].variantOf`, message: "Otázka nemůže být variantou sama sebe." });
    if (q.hint && q.hints?.length) warnings.push({ path: `${base}.questions[${i}].hint`, message: "Otázka má hint i hints; použije se hints." });
  });
  topic.skills.forEach((sk, i) => {
    if (sk.prerequisites.includes(sk.id)) errors.push({ path: `${base}.skills[${i}].prerequisites`, message: "Dovednost nemůže navazovat sama na sebe." });
    if (topic.questions.length > 0 && !topic.questions.some((q) => q.skillId === sk.id))
      warnings.push({ path: `${base}.skills[${i}]`, message: `Dovednost „${sk.title}“ nemá žádnou otázku.` });
  });
  if (topic.skills.length > 0) {
    const without = topic.questions.filter((q) => !q.skillId).length;
    if (without > 0) warnings.push({ path: `${base}.questions`, message: `${without} otázek nemá skillId.` });
  }

  topic.questions.forEach((q, i) => {
    const qp = `${base}.questions[${i}]`;
    if (q.type === "single-choice" || q.type === "multi-choice") {
      const optionIds = q.options.map((o) => o.id);
      const optionTexts = q.options.map((o) => o.text.trim().toLowerCase());
      if (new Set(optionIds).size !== optionIds.length) {
        errors.push({ path: `${qp}.options`, message: "Duplicitní ID možností." });
      }
      if (new Set(optionTexts).size !== optionTexts.length) {
        warnings.push({ path: `${qp}.options`, message: "Dvě možnosti mají stejný text." });
      }
      q.answer.correct.forEach((id, k) => {
        if (!optionIds.includes(id)) {
          errors.push({ path: `${qp}.answer.correct[${k}]`, message: `Správná odpověď „${id}“ není mezi možnostmi.` });
        }
      });
      if (q.type === "multi-choice" && q.answer.correct.length === q.options.length) {
        warnings.push({ path: `${qp}.answer.correct`, message: "Všechny možnosti jsou správné." });
      }
    }
    if (!q.explanation) {
      warnings.push({ path: `${qp}.explanation`, message: "Otázka nemá vysvětlení správné odpovědi." });
    }
  });

  if (topic.notes.length + topic.flashcards.length + topic.questions.length === 0) {
    warnings.push({ path: base, message: "Téma neobsahuje výpisky, kartičky ani otázky." });
  }
  topic.notes.forEach((n, i) => {
    if (n.extension) warnings.push({ path: `${base}.notes[${i}]`, message: "Výpisek obsahuje informaci mimo podklady (extension)." });
  });
}

/** Validate a raw parsed JSON value as a study package (after migration). */
export function validatePackage(raw: unknown): PackageValidationResult {
  const migrated = migratePackage(raw);
  if (!migrated.ok) return { ok: false, errors: [{ path: "", message: migrated.error }], warnings: [] };

  const parsed = StudyPackageV1.safeParse(migrated.data);
  if (!parsed.success) return { ok: false, errors: fromZod(parsed.error.issues), warnings: [] };

  const errors: ValidationMessage[] = [];
  const warnings: ValidationMessage[] = [];
  const keys = new Set<string>();
  parsed.data.topics.forEach((topic, t) => {
    if (keys.has(topic.externalKey)) {
      errors.push({ path: `topics[${t}].externalKey`, message: `Duplicitní klíč tématu: ${topic.externalKey}` });
    }
    keys.add(topic.externalKey);
    checkTopic(topic, t, errors, warnings);
  });

  if (errors.length) return { ok: false, errors, warnings };
  return { ok: true, data: parsed.data, warnings, migratedFrom: migrated.fromVersion };
}

/** Parse JSON text and validate it; JSON syntax errors are reported as errors. */
export function validatePackageText(text: string): PackageValidationResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { ok: false, errors: [{ path: "", message: `Neplatný JSON: ${(e as Error).message}` }], warnings: [] };
  }
  return validatePackage(raw);
}
