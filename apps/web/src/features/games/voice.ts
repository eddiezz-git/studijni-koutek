import { useEffect, useState } from "react";

/** Voices of the device; the list loads asynchronously in some browsers. */
export function useVoices(): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => ("speechSynthesis" in window ? speechSynthesis.getVoices() : []));
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const update = () => setVoices(speechSynthesis.getVoices());
    update();
    speechSynthesis.addEventListener("voiceschanged", update);
    return () => speechSynthesis.removeEventListener("voiceschanged", update);
  }, []);
  return voices;
}

export const voicesFor = (voices: SpeechSynthesisVoice[], lang: string) =>
  voices.filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith(lang.slice(0, 2).toLowerCase()));

/** A function telling whether a language can be read aloud on this device. */
export function useHasVoice(): (lang: string) => boolean {
  const voices = useVoices();
  return (lang) => voicesFor(voices, lang).length > 0;
}
