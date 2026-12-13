import { useEffect, useState, type ReactNode } from "react";
import { BookLogo, CharacterArt } from "./TreeArt";
import type { Character } from "./characters";

/** True while the media query matches; follows resizing and zoom. */
export function useMedia(query: string): boolean {
  const [match, setMatch] = useState(() => typeof matchMedia === "function" && matchMedia(query).matches);
  useEffect(() => {
    const m = matchMedia(query);
    const on = () => setMatch(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, [query]);
  return match;
}

/** Portrait screens and low windows (phone landscape, large zoom) use rows instead of the tree scene. */
export const ROWS_QUERY = "(max-aspect-ratio: 1/1), (max-height: 520px), (max-width: 640px)";

export function Brand() {
  return (
    <div className="tree-brand">
      <BookLogo />
      <span>Studijní koutek</span>
    </div>
  );
}

/** Sign-in screens in the style of the profile picker: tree on the right, form card on the left. */
export function TreeAuth({ character, emoji, children }: { character: Character | "owl" | null; emoji?: string; children: ReactNode }) {
  return (
    <div className="tree-auth">
      <main className="tree-auth-panel">
        <Brand />
        <div className="tree-auth-card">
          <div className="tree-auth-char">
            <CharacterArt character={character} emoji={emoji} />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
