/**
 * Password rule for all accounts, children and parent (ADR-014): at least
 * 6 characters typed on a keyboard, with at least one letter and one digit.
 * Returns an error message in Czech, or null when the password is acceptable.
 */
export const PASSWORD_MIN = 6;
/** @deprecated same as PASSWORD_MIN */
export const CHILD_PASSWORD_MIN = PASSWORD_MIN;

export function childPasswordProblem(password: string): string | null {
  return passwordProblem(password);
}

export function passwordProblem(password: string): string | null {
  if (password.length < PASSWORD_MIN) return `Heslo musí mít alespoň ${PASSWORD_MIN} znaků.`;
  if (/\s/.test(password)) return "Heslo nesmí obsahovat mezery.";
  if (!/\p{L}/u.test(password)) return "Heslo musí obsahovat aspoň jedno písmeno.";
  if (!/\p{N}/u.test(password)) return "Heslo musí obsahovat aspoň jednu číslici.";
  return null;
}
