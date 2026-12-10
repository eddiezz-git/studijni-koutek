import { createInterface } from "node:readline";

/** Ask for a secret without echoing it to the terminal. */
export function askHidden(question: string): Promise<string> {
  return new Promise((resolvePromise) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const output = rl as unknown as { _writeToOutput: (s: string) => void };
    let muted = false;
    output._writeToOutput = (s: string) => {
      if (!muted) process.stdout.write(s);
      else if (s.includes("\n")) process.stdout.write("\n");
    };
    rl.question(question, (answer) => {
      rl.close();
      resolvePromise(answer.trim());
    });
    muted = true;
  });
}

export function ask(question: string): Promise<string> {
  return new Promise((resolvePromise) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    rl.question(question, (answer) => {
      rl.close();
      resolvePromise(answer.trim());
    });
  });
}

export async function confirm(question: string): Promise<boolean> {
  const a = (await ask(`${question} [ano/ne] `)).toLowerCase();
  return a === "ano" || a === "a" || a === "y" || a === "yes";
}

export async function askPin(): Promise<string> {
  const pin = await askHidden("PIN (6 číslic): ");
  if (!/^\d{6}$/.test(pin)) throw new Error("PIN musí mít přesně 6 číslic.");
  if (/^(\d)\1{5}$/.test(pin) || "0123456789".includes(pin) || "9876543210".includes(pin)) {
    throw new Error("PIN je příliš jednoduchý (stejné číslice nebo řada).");
  }
  const again = await askHidden("PIN znovu: ");
  if (again !== pin) throw new Error("PINy se neshodují.");
  return pin;
}

export async function askPassword(): Promise<string> {
  const pw = await askHidden("Heslo (min. 12 znaků): ");
  if (pw.length < 12) throw new Error("Heslo rodiče musí mít alespoň 12 znaků.");
  const again = await askHidden("Heslo znovu: ");
  if (again !== pw) throw new Error("Hesla se neshodují.");
  return pw;
}
