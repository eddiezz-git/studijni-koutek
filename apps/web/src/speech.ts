import { useEffect, useState } from "react";

/**
 * Read-aloud is used only for foreign languages (listening practice), not for
 * Czech study content (ADR-013).
 */
export function speechEnabled(lang: string): boolean {
  return !lang.toLowerCase().startsWith("cs");
}

/** Best available voice for a language, or undefined (feature then hidden). */
function pickVoice(lang: string): SpeechSynthesisVoice | undefined {
  if (!speechEnabled(lang) || !("speechSynthesis" in window)) return undefined;
  const voices = speechSynthesis.getVoices();
  const prefix = lang.slice(0, 2).toLowerCase();
  const matching = voices.filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith(prefix));
  return matching.find((v) => v.localService) ?? matching[0];
}

export function useVoice(lang = "cs"): SpeechSynthesisVoice | undefined {
  const [voice, setVoice] = useState(() => pickVoice(lang));
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const update = () => setVoice(pickVoice(lang));
    update();
    speechSynthesis.addEventListener("voiceschanged", update);
    return () => speechSynthesis.removeEventListener("voiceschanged", update);
  }, [lang]);
  return voice;
}

export function speak(text: string, voice: SpeechSynthesisVoice | undefined, rate = 0.9): void {
  if (!voice || !("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang;
  u.rate = rate;
  speechSynthesis.speak(u);
}

export function stopSpeaking(): void {
  if ("speechSynthesis" in window) speechSynthesis.cancel();
}
