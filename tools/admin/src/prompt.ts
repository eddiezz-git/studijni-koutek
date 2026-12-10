import { createInterface, type Interface } from "node:readline";

// One shared reader for the whole process. Separate readline instances lose
// buffered input when stdin is piped, and an unanswered prompt would let the
// process exit silently.
let rl: Interface | undefined;
let muted = false;
const queued: string[] = [];
const waiting: { resolve: (line: string) => void; reject: (e: Error) => void }[] = [];
let closed = false;

function reader(): Interface {
  if (rl) return rl;
  rl = createInterface({ input: process.stdin, output: process.stdout, terminal: Boolean(process.stdin.isTTY) });
  const out = rl as unknown as { _writeToOutput: (s: string) => void };
  out._writeToOutput = (s: string) => {
    if (!muted) process.stdout.write(s);
    else if (s.includes("\n")) process.stdout.write("\n");
  };
  rl.on("line", (line) => {
    const w = waiting.shift();
    if (w) w.resolve(line.trim());
    else queued.push(line.trim());
  });
  rl.on("close", () => {
    closed = true;
    while (waiting.length) waiting.shift()!.reject(new Error("Vstup skončil dřív, než byla zadána odpověď."));
  });
  return rl;
}

function readLine(question: string, hidden: boolean): Promise<string> {
  reader();
  muted = false;
  process.stdout.write(question);
  muted = hidden;
  const next = queued.shift();
  if (next !== undefined) {
    muted = false;
    if (hidden) process.stdout.write("\n");
    return Promise.resolve(next);
  }
  if (closed) return Promise.reject(new Error("Vstup skončil dřív, než byla zadána odpověď."));
  return new Promise<string>((resolve, reject) => {
    waiting.push({
      resolve: (line) => {
        muted = false;
        resolve(line);
      },
      reject,
    });
  });
}

export function closePrompts(): void {
  rl?.close();
}

export const askHidden = (question: string) => readLine(question, true);
export const ask = (question: string) => readLine(question, false);

export async function confirm(question: string): Promise<boolean> {
  const a = (await ask(`${question} [ano/ne] `)).toLowerCase();
  return a === "ano" || a === "a" || a === "y" || a === "yes";
}

export function checkPin(pin: string): void {
  if (!/^\d{6}$/.test(pin)) throw new Error("PIN musí mít přesně 6 číslic.");
  if (/^(\d)\1{5}$/.test(pin) || "0123456789".includes(pin) || "9876543210".includes(pin)) {
    throw new Error("PIN je příliš jednoduchý (stejné číslice nebo řada).");
  }
}

export async function askPin(): Promise<string> {
  const pin = await askHidden("PIN (6 číslic): ");
  checkPin(pin);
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
