import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  isSoundEnabled,
  playSound,
  setSoundEnabled as persistSoundEnabled,
  unlockAudio,
} from "../utils/sound";

const SoundContext = createContext(null);

export function SoundProvider({ children }) {
  const [soundEnabled, setSoundEnabledState] = useState(() => isSoundEnabled());

  useEffect(() => {
    // Unlock Web Audio cleanly on first user interaction (mobile Safari, Chrome, Edge)
    const handleUnlock = () => {
      unlockAudio();
      window.removeEventListener("pointerdown", handleUnlock);
      window.removeEventListener("touchstart", handleUnlock);
      window.removeEventListener("keydown", handleUnlock);
    };
    window.addEventListener("pointerdown", handleUnlock, { passive: true });
    window.addEventListener("touchstart", handleUnlock, { passive: true });
    window.addEventListener("keydown", handleUnlock, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", handleUnlock);
      window.removeEventListener("touchstart", handleUnlock);
      window.removeEventListener("keydown", handleUnlock);
    };
  }, []);

  const toggleSound = useCallback(() => {
    setSoundEnabledState((prev) => {
      const next = !prev;
      persistSoundEnabled(next);
      if (next) {
        unlockAudio();
        playSound("click", { force: true });
      }
      return next;
    });
  }, []);

  const play = useCallback(
    (kind = "click") => {
      if (!soundEnabled) return;
      unlockAudio();
      playSound(kind);
    },
    [soundEnabled]
  );

  return (
    <SoundContext.Provider value={{ soundEnabled, toggleSound, play }}>
      {children}
    </SoundContext.Provider>
  );
}

export function useSound() {
  const ctx = useContext(SoundContext);
  if (!ctx) {
    return { soundEnabled: false, toggleSound: () => {}, play: () => {} };
  }
  return ctx;
}
