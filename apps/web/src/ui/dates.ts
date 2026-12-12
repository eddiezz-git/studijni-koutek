/** True for today or a later date (YYYY-MM-DD, local time). Pure, no app imports. */
export function isUpcoming(date?: string): boolean {
  if (!date) return false;
  const today = new Date();
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  return date >= iso;
}
