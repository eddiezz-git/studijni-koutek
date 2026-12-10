import type { Question, QuestionOf } from "@sk/schema";
import { parseAuthorNumber, parseCzechNumber, type NumberForm } from "./number.js";
import { equals, format, mul, withinTolerance } from "./rational.js";
import {
  collapseWhitespace,
  levenshtein,
  stripDiacritics,
  stripPunctuation,
  stripTrailingPunctuation,
  unifyTypography,
} from "./text.js";
import { findUnit, splitQuantity } from "./units.js";

export type GradeOutcome = "correct" | "incorrect" | "review";

export type GradeReason =
  | "empty"
  | "not-a-number"
  | "ambiguous-number"
  | "format"
  | "value"
  | "diacritics"
  | "case"
  | "punctuation"
  | "close"
  | "missing-unit"
  | "unknown-unit"
  | "unit"
  | "unit-not-allowed"
  | "manual"
  | "mismatch";

export interface GradeResult {
  outcome: GradeOutcome;
  reason?: GradeReason;
  /** Child's answer in normalized form, for display and statistics. */
  normalized?: string;
}

export type Response =
  | { kind: "choice"; selected: string[] }
  | { kind: "boolean"; value: boolean }
  | { kind: "text"; value: string };

const ok = (normalized?: string): GradeResult => ({ outcome: "correct", normalized });
const wrong = (reason: GradeReason, normalized?: string): GradeResult => ({ outcome: "incorrect", reason, normalized });
const review = (reason: GradeReason, normalized?: string): GradeResult => ({ outcome: "review", reason, normalized });

// ── choice ────────────────────────────────────────────────────────────────

export function gradeChoice(correct: string[], selected: string[]): GradeResult {
  const a = new Set(correct);
  const b = new Set(selected);
  if (b.size === 0) return wrong("empty");
  const same = a.size === b.size && [...a].every((id) => b.has(id));
  return same ? ok(selected.join(",")) : wrong("mismatch", selected.join(","));
}

// ── numbers ───────────────────────────────────────────────────────────────

export function gradeNumeric(spec: QuestionOf<"numeric">["answer"], input: string): GradeResult {
  const expected = parseAuthorNumber(spec.value);
  const tolerance = parseAuthorNumber(spec.tolerance ?? "0");
  const parsed = parseCzechNumber(input);
  if (parsed.kind === "empty") return wrong("empty");
  if (parsed.kind === "invalid") return wrong("not-a-number", collapseWhitespace(input));
  if (parsed.kind === "ambiguous") return review("ambiguous-number", collapseWhitespace(input));

  const shown = format(parsed.value);
  if (!formatAllowed(parsed.form, spec.requiredFormat ?? "any", spec.allowFraction ?? true)) {
    const valueMatches = withinTolerance(parsed.value, expected, tolerance);
    // Right value in a wrong notation is still wrong, but the reason tells the child why.
    return wrong(valueMatches ? "format" : "value", shown);
  }
  return withinTolerance(parsed.value, expected, tolerance) ? ok(shown) : wrong("value", shown);
}

function formatAllowed(form: NumberForm, required: string, allowFraction: boolean): boolean {
  const isFraction = form === "fraction" || form === "mixed";
  switch (required) {
    case "integer":
      return form === "integer";
    case "decimal":
      return form === "decimal" || form === "integer";
    case "fraction":
      return isFraction;
    default:
      return allowFraction || !isFraction;
  }
}

// ── quantities ────────────────────────────────────────────────────────────

export function gradeQuantity(spec: QuestionOf<"quantity">["answer"], input: string): GradeResult {
  const text = collapseWhitespace(input);
  if (!text) return wrong("empty");
  const expectedUnit = findUnit(spec.unit);
  if (!expectedUnit) throw new Error(`Neznámá jednotka v zadání: "${spec.unit}"`);
  const expected = mul(parseAuthorNumber(spec.value), expectedUnit.factor);
  const tolerance = mul(parseAuthorNumber(spec.tolerance ?? "0"), expectedUnit.factor);

  const { number, unit } = splitQuantity(text);
  const parsed = parseCzechNumber(number);
  if (parsed.kind === "empty" || parsed.kind === "invalid") return wrong("not-a-number", text);
  if (parsed.kind === "ambiguous") return review("ambiguous-number", text);
  if (!unit) return wrong("missing-unit", text);

  const given = findUnit(unit);
  if (!given) return review("unknown-unit", text);
  if (given.dimension !== expectedUnit.dimension) return wrong("unit", text);
  const allowed = spec.allowedUnits ?? [];
  if (allowed.length && !allowed.some((u) => findUnit(u)?.symbol === given.symbol)) {
    return wrong("unit-not-allowed", text);
  }
  const value = mul(parsed.value, given.factor);
  const shown = `${format(parsed.value)} ${given.symbol}`;
  return withinTolerance(value, expected, tolerance) ? ok(shown) : wrong("value", shown);
}

// ── text ──────────────────────────────────────────────────────────────────

function baseText(s: string): string {
  return stripTrailingPunctuation(collapseWhitespace(unifyTypography(s)));
}

function lenient(s: string): string {
  return stripDiacritics(stripPunctuation(baseText(s))).toLowerCase();
}

/** Knowledge answers: meaning matters, small slips go to the parent. */
export function gradeTextKnowledge(spec: QuestionOf<"text-knowledge">["answer"], input: string): GradeResult {
  const ignoreCase = spec.ignoreCase ?? true;
  const ignoreDiacritics = spec.ignoreDiacritics ?? false;
  const norm = (s: string) => {
    let t = baseText(s);
    if (ignoreCase) t = t.toLowerCase();
    if (ignoreDiacritics) t = stripDiacritics(t);
    return t;
  };
  const answer = norm(input);
  if (!answer) return wrong("empty");
  const shown = baseText(input);
  if (spec.accepted.some((a) => norm(a) === answer)) return ok(shown);

  const loose = lenient(input);
  for (const a of spec.accepted) {
    const la = lenient(a);
    if (la === loose) {
      // Only case, diacritics or punctuation differ.
      const A = baseText(a).toLowerCase();
      const I = baseText(input).toLowerCase();
      if (!ignoreDiacritics && A !== I && stripDiacritics(A) === stripDiacritics(I)) return wrong("diacritics", shown);
      if (!ignoreCase && (ignoreDiacritics ? stripDiacritics(A) === stripDiacritics(I) : A === I)) return wrong("case", shown);
      return review("punctuation", shown);
    }
  }
  const closeEnough = spec.accepted.some((a) => {
    const la = lenient(a);
    const limit = Math.max(1, Math.floor(la.length / 8));
    return la.length >= 4 && levenshtein(la, loose) <= limit;
  });
  return closeEnough ? review("close", shown) : wrong("mismatch", shown);
}

/** Spelling tasks: exact form matters, including diacritics and case. */
export function gradeTextSpelling(spec: QuestionOf<"text-spelling">["answer"], input: string): GradeResult {
  const checkPunctuation = spec.checkPunctuation ?? true;
  const norm = (s: string) => {
    const t = collapseWhitespace(unifyTypography(s));
    return checkPunctuation ? t : stripPunctuation(t);
  };
  const answer = norm(input);
  if (!answer) return wrong("empty");
  if (spec.accepted.some((a) => norm(a) === answer)) return ok(answer);

  for (const a of spec.accepted) {
    const expected = norm(a);
    if (stripDiacritics(expected) === stripDiacritics(answer)) return wrong("diacritics", answer);
    if (expected.toLowerCase() === answer.toLowerCase()) return wrong("case", answer);
    if (checkPunctuation && stripPunctuation(expected) === stripPunctuation(answer)) return wrong("punctuation", answer);
  }
  return wrong("mismatch", answer);
}

// ── dispatch ──────────────────────────────────────────────────────────────

export function gradeQuestion(question: Question, response: Response): GradeResult {
  switch (question.type) {
    case "single-choice":
    case "multi-choice":
      if (response.kind !== "choice") return wrong("mismatch");
      return gradeChoice(question.answer.correct, response.selected);
    case "true-false": {
      if (response.kind !== "boolean") return wrong("mismatch");
      const shown = response.value ? "pravda" : "nepravda";
      return response.value === question.answer.correct ? ok(shown) : wrong("mismatch", shown);
    }
    case "text-knowledge":
      return response.kind === "text" ? gradeTextKnowledge(question.answer, response.value) : wrong("mismatch");
    case "text-spelling":
      return response.kind === "text" ? gradeTextSpelling(question.answer, response.value) : wrong("mismatch");
    case "numeric":
      return response.kind === "text" ? gradeNumeric(question.answer, response.value) : wrong("mismatch");
    case "quantity":
      return response.kind === "text" ? gradeQuantity(question.answer, response.value) : wrong("mismatch");
    case "open":
      return review("manual", response.kind === "text" ? collapseWhitespace(response.value) : undefined);
  }
}

/** Equality helper exported for tests and statistics. */
export { equals };
