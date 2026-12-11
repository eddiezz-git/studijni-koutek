/**
 * Password rule for child accounts (ADR-014): at least 6 characters typed on a
 * keyboard, with at least one letter and one digit. Returns an error message
 * in Czech, or null when the password is acceptable.
 */
export const CHILD_PASSWORD_MIN = 6;

export function childPasswordProblem(password: string): string | null {
  if (password.length < CHILD_PASSWORD_MIN) return `Heslo musí mít alespoň ${CHILD_PASSWORD_MIN} znaků.`;
  if (/\s/.test(password)) return "Heslo nesmí obsahovat mezery.";
  if (!/\p{L}/u.test(password)) return "Heslo musí obsahovat aspoň jedno písmeno.";
  if (!/\p{N}/u.test(password)) return "Heslo musí obsahovat aspoň jednu číslici.";
  return null;
}
