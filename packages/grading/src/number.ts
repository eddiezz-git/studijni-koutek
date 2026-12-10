import { rational, type Rational } from "./rational.js";

export type NumberForm = "integer" | "decimal" | "fraction" | "mixed";

export type NumberParseResult =
  | { kind: "ok"; value: Rational; form: NumberForm }
  | { kind: "ambiguous"; reason: string }
  | { kind: "invalid" }
  | { kind: "empty" };

const SPACES = /[\s   ]+/g;

function signOf(s: string): bigint {
  return s === "-" ? -1n : 1n;
}

/**
 * Parse a number as a Czech child or parent would write it.
 *
 * - Decimal comma and decimal point: "1,5", "1.5", ",5".
 * - Thousands separated by spaces: "1 330", "12 500,25".
 * - Signs: "-", "+", Unicode minus "−", en dash "–".
 * - Fractions "3/2", "3 / 2" and mixed numbers "1 1/2".
 * - "1.500" (point + exactly three digits) is ambiguous: decimal or thousands.
 */
export function parseCzechNumber(input: string): NumberParseResult {
  let s = input.normalize("NFKC").trim();
  if (!s) return { kind: "empty" };
  s = s.replace(/^[−–]/, "-").replace(SPACES, " ");
  s = s.replace(/\s*\/\s*/g, "/");
  if (/^[+-]\s/.test(s)) s = s[0] + s.slice(1).trimStart();

  // Mixed number "1 1/2"
  let m = s.match(/^([+-]?)(\d+) (\d+)\/(\d+)$/);
  if (m) {
    const [, sign, whole, num, den] = m as unknown as [string, string, string, string, string];
    if (BigInt(den) === 0n) return { kind: "invalid" };
    const value = rational(signOf(sign) * (BigInt(whole) * BigInt(den) + BigInt(num)), BigInt(den));
    return { kind: "ok", value, form: "mixed" };
  }

  // Thousands groups: "1 330", "12 500,25"
  if (/^[+-]?\d{1,3}( \d{3})+([,.]\d+)?$/.test(s)) s = s.replace(/ /g, "");
  if (s.includes(" ")) return { kind: "invalid" };

  // Fraction "3/2"
  m = s.match(/^([+-]?)(\d+)\/(\d+)$/);
  if (m) {
    const [, sign, num, den] = m as unknown as [string, string, string, string];
    if (BigInt(den) === 0n) return { kind: "invalid" };
    return { kind: "ok", value: rational(signOf(sign) * BigInt(num), BigInt(den)), form: "fraction" };
  }

  if (s.includes(",") && s.includes(".")) {
    return { kind: "ambiguous", reason: "Obsahuje čárku i tečku." };
  }

  // Integer
  m = s.match(/^([+-]?)(\d+)$/);
  if (m) {
    const [, sign, digits] = m as unknown as [string, string, string];
    return { kind: "ok", value: rational(signOf(sign) * BigInt(digits)), form: "integer" };
  }

  // Trailing separator "15." / "15,"
  if (/^[+-]?\d+[,.]$/.test(s)) return { kind: "ambiguous", reason: "Číslo končí čárkou nebo tečkou." };

  // Decimal
  m = s.match(/^([+-]?)(\d*)([,.])(\d+)$/);
  if (m) {
    const [, sign, intPart, sep, frac] = m as unknown as [string, string, string, string, string];
    if (sep === "." && frac.length === 3 && /^[1-9]\d{0,2}$/.test(intPart)) {
      return { kind: "ambiguous", reason: "Tečka může být desetinná, nebo oddělovat tisíce." };
    }
    const n = BigInt((intPart || "0") + frac);
    const d = 10n ** BigInt(frac.length);
    return { kind: "ok", value: rational(signOf(sign) * n, d), form: "decimal" };
  }

  return { kind: "invalid" };
}

/** Parse a value that must be valid (author-supplied data); throws otherwise. */
export function parseAuthorNumber(input: string): Rational {
  const r = parseCzechNumber(input);
  if (r.kind !== "ok") throw new Error(`Neplatná číselná hodnota v zadání: "${input}"`);
  return r.value;
}
