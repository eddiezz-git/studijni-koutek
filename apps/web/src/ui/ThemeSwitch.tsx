import { useState } from "react";
import { applyTheme, loadTheme, type ThemeChoice } from "../device";

const LABELS: Record<ThemeChoice, string> = { light: "Světlý", dark: "Tmavý", system: "Podle zařízení" };

export function ThemeSwitch() {
  const [theme, setTheme] = useState<ThemeChoice>(loadTheme());
  return (
    <div className="segmented" role="radiogroup" aria-label="Vzhled">
      {(Object.keys(LABELS) as ThemeChoice[]).map((t) => (
        <button
          key={t}
          role="radio"
          aria-checked={theme === t}
          className={theme === t ? "on" : ""}
          onClick={() => {
            applyTheme(t);
            setTheme(t);
          }}
        >
          {LABELS[t]}
        </button>
      ))}
    </div>
  );
}
