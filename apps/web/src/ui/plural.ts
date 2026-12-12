/** Czech plural: plural(1, ["otázka", "otázky", "otázek"]) → "1 otázka", 3 → "3 otázky", 5 → "5 otázek". */
export function plural(n: number, forms: [one: string, few: string, many: string]): string {
  const form = n === 1 ? forms[0] : n >= 2 && n <= 4 ? forms[1] : forms[2];
  return `${n} ${form}`;
}

export const QUESTIONS: [string, string, string] = ["otázka", "otázky", "otázek"];
export const TOPICS: [string, string, string] = ["téma", "témata", "témat"];
