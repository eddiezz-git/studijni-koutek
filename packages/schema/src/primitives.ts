import { z } from "zod";

/** Stable local identifier: letters, digits, "-" and "_", max 64 chars. */
export const LocalId = z
  .string()
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/, "ID smí obsahovat jen písmena bez diakritiky, číslice, - a _ (max. 64 znaků)");

/** Human-readable slug used for de-duplication across imports. */
export const ExternalKey = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]{1,99}$/, "Klíč smí obsahovat jen malá písmena bez diakritiky, číslice a pomlčky");

/** Pseudonym of a student inside an exchanged package (never a real name). */
export const StudentPseudonym = z
  .string()
  .regex(/^student-[a-z0-9]{1,16}$/, "Dítě se v balíčku uvádí pseudonymem, např. student-a");

/** ISO date YYYY-MM-DD. */
export const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Datum ve tvaru RRRR-MM-DD");

/**
 * A number written as text so that the exact notation survives the exchange:
 * "1,5", "1.5", "-3", "3/2", "1 330".
 */
export const NumericString = z.string().min(1).max(40);

export const NonEmptyText = z.string().trim().min(1, "Text nesmí být prázdný");

export const LanguageCode = z.enum(["cs", "en", "de"]);

/** Stable skill id shared across topics and imports, e.g. "mat-nasobeni-s-nulami". */
export const SkillId = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+){0,9}$/, "Id dovednosti malými písmeny s pomlčkami, např. mat-mala-nasobilka").max(60);
