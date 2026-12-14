/**
 * Profiles registered on this device by a parent (ADR-008). Read before any
 * sign-in, so nothing here comes from the database at that moment.
 * Stored in localStorage: a few names and ids, no results or content.
 */
export interface DeviceProfile {
  studentId: string;
  displayName: string;
  avatar: string;
  grade: number;
}

export interface DeviceConfig {
  familyId: string;
  profiles: DeviceProfile[];
  /** Parent sign-in e-mail, so the account switcher only asks for the password. */
  parentEmail?: string;
  /** Set up automatically from the public list (ADR-029); a parent's own choice clears it. */
  auto?: boolean;
}

const KEY = "sk.device.v1";

export function loadDevice(): DeviceConfig | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const cfg = JSON.parse(raw) as DeviceConfig;
    return cfg.familyId && Array.isArray(cfg.profiles) ? cfg : null;
  } catch {
    return null;
  }
}

export function saveDevice(cfg: DeviceConfig): void {
  localStorage.setItem(KEY, JSON.stringify(cfg));
}

const PARENT_EMAIL_KEY = "sk.parentEmail";
/** Family parent e-mail from the build (.env.local VITE_PARENT_EMAIL): even a new device asks only for the password. */
const DEFAULT_PARENT_EMAIL = (import.meta.env.VITE_PARENT_EMAIL as string | undefined) ?? "";

/** Parent e-mail remembered on this device (switching to the parent asks only for the password). */
export function rememberedParentEmail(): string {
  try {
    return localStorage.getItem(PARENT_EMAIL_KEY) ?? loadDevice()?.parentEmail ?? DEFAULT_PARENT_EMAIL;
  } catch {
    return DEFAULT_PARENT_EMAIL;
  }
}

export function rememberParentEmail(email: string): void {
  try {
    if (email) localStorage.setItem(PARENT_EMAIL_KEY, email);
  } catch {
    /* storage unavailable */
  }
}

export function forgetDevice(): void {
  localStorage.removeItem(KEY);
}

export function deviceId(): string {
  const key = "sk.deviceId";
  let id = localStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(key, id);
  }
  return id;
}

export const AVATARS = ["🦊", "🐰", "🦉", "🐢", "🐝", "🐬", "🦄", "🐼", "🐸"];

export type ThemeChoice = "light" | "dark" | "system";

export function loadTheme(): ThemeChoice {
  const t = localStorage.getItem("sk.theme");
  // A new device or a guest window starts dark (the evening scene of the tree); a choice made once stays.
  if (t === null) return "dark";
  return t === "light" || t === "dark" ? t : "system";
}

export function applyTheme(t: ThemeChoice): void {
  localStorage.setItem("sk.theme", t);
  const dark = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0b1220" : "#2f6f5e");
}
