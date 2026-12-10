import { speak, useVoice } from "../speech";

export function SpeakButton({ text, lang = "cs", large = false }: { text: string; lang?: string; large?: boolean }) {
  const voice = useVoice(lang);
  if (!voice) return null; // no voice on this device: the app works without it
  return (
    <button
      type="button"
      className={`speak ${large ? "large" : ""}`}
      aria-label="Přečíst nahlas"
      onClick={(e) => {
        e.stopPropagation();
        speak(text, voice);
      }}
    >
      🔊
    </button>
  );
}
