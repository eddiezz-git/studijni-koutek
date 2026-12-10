import { rational, type Rational } from "./rational.js";

export type Dimension = "length" | "mass" | "volume" | "area" | "time" | "pressure";

export interface UnitDef {
  symbol: string;
  dimension: Dimension;
  /** Multiplier to the base unit of the dimension (m, g, l, m², s, Pa). */
  factor: Rational;
}

const r = (n: bigint, d: bigint = 1n) => rational(n, d);

const DEFS: UnitDef[] = [
  { symbol: "mm", dimension: "length", factor: r(1n, 1000n) },
  { symbol: "cm", dimension: "length", factor: r(1n, 100n) },
  { symbol: "dm", dimension: "length", factor: r(1n, 10n) },
  { symbol: "m", dimension: "length", factor: r(1n) },
  { symbol: "km", dimension: "length", factor: r(1000n) },
  { symbol: "mg", dimension: "mass", factor: r(1n, 1000n) },
  { symbol: "g", dimension: "mass", factor: r(1n) },
  { symbol: "dag", dimension: "mass", factor: r(10n) },
  { symbol: "kg", dimension: "mass", factor: r(1000n) },
  { symbol: "q", dimension: "mass", factor: r(100_000n) },
  { symbol: "t", dimension: "mass", factor: r(1_000_000n) },
  { symbol: "ml", dimension: "volume", factor: r(1n, 1000n) },
  { symbol: "cl", dimension: "volume", factor: r(1n, 100n) },
  { symbol: "dl", dimension: "volume", factor: r(1n, 10n) },
  { symbol: "l", dimension: "volume", factor: r(1n) },
  { symbol: "hl", dimension: "volume", factor: r(100n) },
  { symbol: "cm³", dimension: "volume", factor: r(1n, 1000n) },
  { symbol: "dm³", dimension: "volume", factor: r(1n) },
  { symbol: "m³", dimension: "volume", factor: r(1000n) },
  { symbol: "mm²", dimension: "area", factor: r(1n, 1_000_000n) },
  { symbol: "cm²", dimension: "area", factor: r(1n, 10_000n) },
  { symbol: "dm²", dimension: "area", factor: r(1n, 100n) },
  { symbol: "m²", dimension: "area", factor: r(1n) },
  { symbol: "a", dimension: "area", factor: r(100n) },
  { symbol: "ha", dimension: "area", factor: r(10_000n) },
  { symbol: "km²", dimension: "area", factor: r(1_000_000n) },
  { symbol: "s", dimension: "time", factor: r(1n) },
  { symbol: "min", dimension: "time", factor: r(60n) },
  { symbol: "h", dimension: "time", factor: r(3600n) },
  { symbol: "Pa", dimension: "pressure", factor: r(1n) },
  { symbol: "kPa", dimension: "pressure", factor: r(1000n) },
  { symbol: "MPa", dimension: "pressure", factor: r(1_000_000n) },
];

const ALIASES: Record<string, string> = {
  dkg: "dag",
  hod: "h",
  sec: "s",
  cm3: "cm³",
  dm3: "dm³",
  m3: "m³",
  mm2: "mm²",
  cm2: "cm²",
  dm2: "dm²",
  m2: "m²",
  km2: "km²",
  ccm: "cm³",
};

const BY_SYMBOL = new Map(DEFS.map((d) => [d.symbol, d]));
// Case-insensitive lookup is safe except for the pascal family, handled explicitly.
const BY_LOWER = new Map(DEFS.filter((d) => d.dimension !== "pressure").map((d) => [d.symbol.toLowerCase(), d]));
const PRESSURE_LOWER: Record<string, string> = { pa: "Pa", kpa: "kPa", mpa: "MPa" };

export function findUnit(raw: string): UnitDef | undefined {
  const s = raw.normalize("NFC").trim().replace(/\.$/, "");
  const exact = BY_SYMBOL.get(s) ?? BY_SYMBOL.get(ALIASES[s] ?? "");
  if (exact) return exact;
  const lower = s.toLowerCase();
  const pressure = PRESSURE_LOWER[lower];
  if (pressure) return BY_SYMBOL.get(pressure);
  return BY_LOWER.get(lower) ?? BY_SYMBOL.get(ALIASES[lower] ?? "");
}

/** Split "25 kPa", "25kPa", "0,5 l" into number text and unit text. */
export function splitQuantity(input: string): { number: string; unit: string } {
  const s = input.normalize("NFC").trim();
  const m = s.match(/^(.*?)[\s ]*(\p{L}[\p{L}²³0-9]*\.?)$/u);
  if (!m || !/\d/.test(m[1] ?? "")) return { number: s, unit: "" };
  return { number: (m[1] ?? "").trim(), unit: m[2] ?? "" };
}
