import { useEffect, useState } from "react";
import { ArrowRight, Volume2, VolumeX, Wallet } from "lucide-react";
import { useSound } from "../context/SoundContext";
import { playSound, unlockAudio } from "../utils/sound";

const LETTERS = "SpendWise".split("");
const INTRO_DURATION_MS = 3400;

export function IntroSplash({ onFinish }) {
  const { soundEnabled, toggleSound } = useSound();
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    // Attempt intro sound immediately if audio is already unlocked (e.g., on Replay Intro click)
    if (soundEnabled) {
      playSound("intro");
    }

    const exitTimer = setTimeout(() => {
      setExiting(true);
    }, INTRO_DURATION_MS - 450);

    const finishTimer = setTimeout(() => {
      onFinish?.();
    }, INTRO_DURATION_MS);

    return () => {
      clearTimeout(exitTimer);
      clearTimeout(finishTimer);
    };
  }, [onFinish, soundEnabled]);

  const handleSkip = () => {
    if (soundEnabled) playSound("whoosh");
    setExiting(true);
    setTimeout(() => onFinish?.(), 260);
  };

  const handleAudioButton = () => {
    unlockAudio();
    if (!soundEnabled) {
      toggleSound();
      playSound("intro", { force: true });
    } else {
      toggleSound();
    }
  };

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#070B16] text-white overflow-hidden select-none transition-all duration-500 ${
        exiting ? "opacity-0 scale-105 pointer-events-none" : "opacity-100 scale-100"
      }`}
      role="dialog"
      aria-label="SpendWise Title Intro"
    >
      {/* Ambient cinematic background */}
      <div className="absolute inset-0 bg-cinema-grid opacity-60 pointer-events-none" />
      <div className="absolute top-1/4 left-1/4 h-72 w-72 sm:h-96 sm:w-96 rounded-full bg-indigo-600/30 blur-[110px] animate-orb-float pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 h-72 w-72 sm:h-96 sm:w-96 rounded-full bg-blue-600/25 blur-[110px] animate-orb-float-alt pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-48 w-48 sm:h-72 sm:w-72 rounded-full bg-emerald-500/15 blur-[90px] pointer-events-none" />

      {/* Top Controls */}
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={handleAudioButton}
          className="inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 backdrop-blur-md px-3.5 py-2 text-xs font-semibold text-white transition-all"
          aria-label={soundEnabled ? "Mute intro sound" : "Enable intro sound"}
        >
          {soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-emerald-300" /> : <VolumeX className="h-3.5 w-3.5 text-slate-300" />}
          <span className="hidden sm:inline">{soundEnabled ? "Sound On" : "Play Sound"}</span>
        </button>

        <button
          type="button"
          onClick={handleSkip}
          className="inline-flex items-center gap-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 backdrop-blur-md px-3.5 py-2 text-xs font-semibold text-white transition-all"
        >
          Skip
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Center Cinematic Title Reveal */}
      <div className="relative z-10 flex flex-col items-center text-center px-6">
        {/* Glowing Logo Emblem */}
        <div className="relative mb-6 sm:mb-8">
          <div className="absolute inset-0 rounded-3xl bg-indigo-500/40 blur-2xl animate-pulse" />
          <div className="relative h-20 w-20 sm:h-24 sm:w-24 rounded-3xl bg-gradient-to-br from-indigo-500 via-blue-600 to-emerald-500 p-[2px] shadow-2xl animate-emblem-pop">
            <div className="h-full w-full rounded-[22px] bg-[#0F172A] flex items-center justify-center overflow-hidden relative">
              <Wallet className="h-10 w-10 sm:h-12 sm:w-12 text-white relative z-10" />
              <div
                className="absolute inset-0 bg-gradient-to-r from-transparent via-white/35 to-transparent animate-light-sweep"
                style={{ animationDelay: "0.75s" }}
              />
            </div>
          </div>
        </div>

        {/* Kinetic Letter-by-Letter Brand Title */}
        <h1 className="relative text-5xl sm:text-7xl md:text-8xl font-extrabold tracking-tight leading-none overflow-hidden py-1">
          {LETTERS.map((char, idx) => (
            <span
              key={`${char}-${idx}`}
              className={`animate-letter-reveal ${
                idx >= 5
                  ? "bg-gradient-to-r from-indigo-400 via-blue-400 to-emerald-400 bg-clip-text text-transparent"
                  : "text-white"
              }`}
              style={{ animationDelay: `${0.35 + idx * 0.065}s` }}
            >
              {char}
            </span>
          ))}
        </h1>

        {/* Growing Accent Underline */}
        <div
          className="mt-4 sm:mt-5 h-1 w-36 sm:w-56 rounded-full bg-gradient-to-r from-indigo-500 via-blue-500 to-emerald-400 animate-line-grow"
          style={{ animationDelay: "0.95s" }}
        />

        {/* Tagline */}
        <p
          className="mt-4 sm:mt-5 text-sm sm:text-lg font-medium tracking-[0.2em] uppercase text-slate-300 animate-fade-in-up"
          style={{ animationDelay: "1.15s" }}
        >
          Take Control of Your Money
        </p>

        {/* Tiny origin badge */}
        <p
          className="mt-3 text-[11px] sm:text-xs font-semibold tracking-wider text-indigo-300/80 animate-fade-in"
          style={{ animationDelay: "1.45s" }}
        >
          Personal Finance · Built for India (₹)
        </p>
      </div>

      {/* Bottom Cinematic Progress Bar */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 w-48 sm:w-64 h-1 rounded-full bg-white/10 overflow-hidden">
        <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-blue-500 to-emerald-400 animate-progress-fill" />
      </div>
    </div>
  );
}
