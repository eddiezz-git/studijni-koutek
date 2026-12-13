// Vector art of the profile picker (ADR-027): logo and three characters with
// separate moving parts (.tail, .ear, .eyes, .head) for the CSS animations.
import type { Character } from "./characters";

export function BookLogo() {
  return (
    <svg viewBox="0 0 100 74" aria-hidden="true" className="tree-logo-mark">
      <path fill="#f3c477" stroke="#1b4a40" strokeWidth="4" d="M3 63L11 39Q32 37 50 50Q69 37 89 39L97 63Q72 58 50 70Q28 58 3 63Z" />
      <path fill="#fffdf3" stroke="#1b4a40" strokeWidth="3" d="M50 64Q31 52 9 55L16 32Q39 32 50 45Q64 32 84 32L91 55Q68 52 50 64Z" />
      <path stroke="#245b41" strokeWidth="4" fill="none" d="M50 64V23" />
      <path fill="#659447" d="M51 31Q51 3 79 3Q77 26 51 31M49 25Q25 23 23 5Q47 4 49 25" />
    </svg>
  );
}

export function Fox() {
  return (
    <svg viewBox="0 0 180 158" aria-hidden="true" className="tree-char">
      <g className="tail">
        <path fill="#d86c34" d="M88 138Q12 165 9 77Q26 97 52 99Q78 102 88 138" />
        <path fill="#fff1d6" d="M9 77Q26 97 52 99L37 104L41 115L29 111L23 127Q9 109 9 77" />
      </g>
      <path fill="#de773d" d="M49 145Q42 117 78 71L119 72Q148 139 130 145Z" />
      <ellipse cx="97" cy="116" rx="22" ry="29" fill="#ffefdb" />
      <path fill="#338077" d="M66 85L118 81L119 97L70 101L62 127L48 122Z" />
      <path fill="#e78142" d="M49 57L48 9Q73 15 84 31Q100 27 116 31Q130 12 149 9L147 60L157 72Q98 117 38 72Z" />
      <path fill="#8a4933" d="M56 21L75 35L56 46ZM141 21L123 35L140 46Z" />
      <path fill="#fff4e0" d="M38 72Q69 53 98 77Q127 52 157 72Q100 120 38 72" />
      <g fill="#382922" className="eyes">
        <ellipse cx="76" cy="60" rx="4" ry="5" />
        <ellipse cx="120" cy="60" rx="4" ry="5" />
      </g>
      <path fill="#382922" d="M90 73Q98 70 106 73Q99 86 90 73" />
      <path d="M97 79Q102 86 111 79" fill="none" stroke="#593729" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function Rabbit() {
  return (
    <svg viewBox="0 0 180 158" aria-hidden="true" className="tree-char">
      <g stroke="#c89d79" strokeWidth="2" fill="#fff5df">
        <circle cx="133" cy="127" r="15" />
        <ellipse cx="93" cy="118" rx="39" ry="30" />
        <g className="ear">
          <ellipse cx="68" cy="40" rx="15" ry="39" transform="rotate(-16 68 40)" />
          <ellipse cx="68" cy="40" rx="7" ry="29" transform="rotate(-16 68 40)" fill="#f3bcaa" stroke="none" />
        </g>
        <g transform="rotate(18 112 40)">
          <ellipse cx="112" cy="40" rx="15" ry="39" />
          <ellipse cx="112" cy="40" rx="7" ry="29" fill="#f3bcaa" stroke="none" />
        </g>
        <ellipse cx="90" cy="80" rx="47" ry="35" />
      </g>
      <g className="eyes" fill="#4a3727">
        <ellipse cx="71" cy="78" rx="4" ry="5" />
        <ellipse cx="109" cy="78" rx="4" ry="5" />
      </g>
      <path d="M83 85Q90 82 97 85L90 91Z" fill="#b77467" />
      <path d="M82 91Q90 98 98 91" stroke="#674435" fill="none" strokeWidth="2" />
      <path fill="#d27d79" d="M92 118Q55 95 73 133L92 122Q127 145 112 107Z" />
      <circle cx="92" cy="120" r="6" fill="#ae5457" />
    </svg>
  );
}

export function Owl() {
  return (
    <svg viewBox="0 0 180 158" aria-hidden="true" className="tree-char">
      <ellipse cx="90" cy="94" rx="60" ry="59" fill="#985834" />
      <g className="head">
        <path d="M28 10L53 24Q90 12 127 24L152 10Q175 107 90 112Q7 107 28 10" fill="#b87745" />
        <g fill="#ffe5ae" stroke="#49352c" strokeWidth="4">
          <circle cx="60" cy="65" r="29" />
          <circle cx="120" cy="65" r="29" />
        </g>
        <g fill="#332620" className="eyes">
          <ellipse cx="63" cy="65" rx="6" ry="8" />
          <ellipse cx="117" cy="65" rx="6" ry="8" />
        </g>
        <path fill="#e1a032" d="M81 79L90 74L99 79L90 91Z" />
      </g>
      <path fill="#276457" stroke="#fdf1d0" strokeWidth="4" d="M90 151L45 137L40 99L90 111L140 99L135 137Z" />
      <path d="M90 112V149" stroke="#f8dda0" strokeWidth="3" />
      <g fill="#dc9b3d">
        <ellipse cx="63" cy="150" rx="12" ry="5" />
        <ellipse cx="117" cy="150" rx="12" ry="5" />
      </g>
    </svg>
  );
}

/** Emoji avatar in a round badge, for children beyond the illustrated characters. */
export function EmojiBadge({ emoji }: { emoji: string }) {
  return (
    <svg viewBox="0 0 180 158" aria-hidden="true" className="tree-char">
      <circle cx="90" cy="84" r="64" fill="#fffef8" stroke="#26423733" strokeWidth="3" />
      <text x="90" y="86" textAnchor="middle" dominantBaseline="central" fontSize="70">{emoji}</text>
    </svg>
  );
}

export function CharacterArt({ character, emoji }: { character: Character | "owl" | null; emoji?: string }) {
  if (character === "fox") return <Fox />;
  if (character === "rabbit") return <Rabbit />;
  if (character === "owl") return <Owl />;
  return <EmojiBadge emoji={emoji ?? "🙂"} />;
}
