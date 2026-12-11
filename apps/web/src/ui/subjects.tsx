import { subjectLabel } from "../features/library/student";

/** Icon and colour slot of a subject (colours are CSS classes, see styles.css). */
const META: Record<string, { icon: string; tone: string }> = {
  matematika: { icon: "📐", tone: "blue" },
  "cesky-jazyk": { icon: "✏️", tone: "red" },
  cestina: { icon: "✏️", tone: "red" },
  prvouka: { icon: "🌍", tone: "teal" },
  prirodoveda: { icon: "🌿", tone: "green" },
  vlastiveda: { icon: "🏰", tone: "amber" },
  "anglicky-jazyk": { icon: "🔤", tone: "violet" },
  anglictina: { icon: "🔤", tone: "violet" },
  "anglictina-navic": { icon: "🔤", tone: "violet" },
  "hudebni-vychova": { icon: "🎵", tone: "teal" },
  "vytvarna-vychova": { icon: "🎨", tone: "amber" },
  "telesna-vychova": { icon: "🤸", tone: "green" },
  "pracovni-cinnosti": { icon: "🛠️", tone: "gray" },
  informatika: { icon: "💻", tone: "blue" },
  "osobnostni-a-socialni-vychova": { icon: "🤝", tone: "red" },
};

export function subjectMeta(subject: string): { label: string; icon: string; tone: string } {
  const m = META[subject] ?? { icon: "📘", tone: "gray" };
  return { label: subjectLabel(subject), ...m };
}

export function SubjectChip({ subject }: { subject: string }) {
  const m = subjectMeta(subject);
  return (
    <span className={`subject-chip tone-${m.tone}`}>
      <span aria-hidden="true">{m.icon}</span> {m.label}
    </span>
  );
}

/** Czech vocative for a greeting: Maruška → Maruško. Names not ending in -a stay as they are. */
export function vocative(name: string): string {
  if (/[aá]$/.test(name)) return name.slice(0, -1) + "o";
  return name;
}

/** Exam date relative to today: "dnes", "zítra", "15. 12." (null without a date). */
export function examText(date?: string): string | null {
  if (!date) return null;
  const d = new Date(`${date}T12:00:00`);
  const days = Math.round((d.getTime() - new Date().setHours(12, 0, 0, 0)) / 86_400_000);
  if (days === 0) return "dnes";
  if (days === 1) return "zítra";
  return `${d.getDate()}. ${d.getMonth() + 1}.`;
}

export function isUpcoming(date?: string): boolean {
  if (!date) return false;
  const today = new Date();
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  return date >= iso;
}
