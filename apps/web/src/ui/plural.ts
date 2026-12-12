/** Czech plural: plural(1, ["otázka", "otázky", "otázek"]) → "1 otázka", 3 → "3 otázky", 5 → "5 otázek". */
export function plural(n: number, forms: [one: string, few: string, many: string]): string {
  const form = n === 1 ? forms[0] : n >= 2 && n <= 4 ? forms[1] : forms[2];
  return `${n} ${form}`;
}

export const QUESTIONS: [string, string, string] = ["otázka", "otázky", "otázek"];
export const TOPICS: [string, string, string] = ["téma", "témata", "témat"];

/** "2 ze 3 otázek", "4 z 5 otázek": count out of total (genitive plural after "z/ze"). */
export function outOf(correct: number, total: number, genitive = "otázek"): string {
  const ze = /^(2|3|4|7|1[2347]|[2347]\d)$/.test(String(total)) || (total >= 200 && total < 500);
  return `${correct} ${ze ? "ze" : "z"} ${total} ${total === 1 ? "otázky" : genitive}`;
}
