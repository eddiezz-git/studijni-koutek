// Reading aloud in games (ADR-028): Czech instructions for a beginning reader,
// English words and sentences. Without a voice the game works silently.
import { useCallback, useState } from "react";
import { useVoices, voicesFor } from "./voice";

export interface Speaker {
  /** Read a text in a language; slow = for repeating. */
  say: (text: string, lang?: string, slow?: boolean) => void;
  can: (lang?: string) => boolean;
  /** Voice chosen for English (the child may pick another). */
  voiceName: string;
  voices: SpeechSynthesisVoice[];
  setVoiceName: (n: string) => void;
}

export function useSpeaker(muted: boolean): Speaker {
  const voices = useVoices();
  const [voiceName, setVoiceNameState] = useState(() => {
    try {
      return localStorage.getItem("sk.voice.en") ?? "";
    } catch {
      return "";
    }
  });
  const setVoiceName = (n: string) => {
    setVoiceNameState(n);
    try {
      localStorage.setItem("sk.voice.en", n);
    } catch {
      /* ignore */
    }
  };
  const pick = useCallback(
    (lang: string) => {
      const list = voicesFor(voices, lang);
      return (lang.startsWith("en") ? list.find((v) => v.name === voiceName) : undefined) ?? list.find((v) => v.localService) ?? list[0];
    },
    [voices, voiceName],
  );
  const say = useCallback(
    (text: string, lang = "cs", slow = false) => {
      if (muted || !("speechSynthesis" in window)) return;
      const v = pick(lang);
      if (!v) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.voice = v;
      u.lang = v.lang;
      u.rate = slow ? 0.6 : 0.9;
      speechSynthesis.speak(u);
    },
    [muted, pick],
  );
  return { say, can: (lang = "cs") => !muted && !!pick(lang), voiceName, voices: voicesFor(voices, "en"), setVoiceName };
}
