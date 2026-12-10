import React, { useEffect, useState } from 'react';
import { Music4 } from 'lucide-react';

interface SplashScreenProps {
  onFinish: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onFinish }) => {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => {
      setExiting(true);
    }, 1500);

    const finishTimer = setTimeout(() => {
      onFinish();
    }, 2150);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(finishTimer);
    };
  }, [onFinish]);

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden select-none transition-all duration-[650ms] ease-out bg-[#E0F7F9] dark:bg-[#0f0518] ${
        exiting ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Velvet Neon / Frozen Lagoon Ambient Orbs */}
      <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#26c6da]/25 dark:bg-[#d946ef]/20 blur-[120px] animate-pulse pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-[#E5C16C]/25 dark:bg-[#22d3ee]/20 blur-[120px] animate-pulse pointer-events-none" />

      {/* Center Orbit Emblem */}
      <div className="relative flex items-center justify-center w-44 h-44 mb-8">
        {/* Outer Spinning Orbit Ring (12s reverse) */}
        <div className="absolute inset-0 rounded-full border-2 border-dashed border-[#26c6da]/45 dark:border-[#22d3ee]/45 animate-reverse-spin" />

        {/* Inner Spinning Orbit Ring (8s forward) */}
        <div className="absolute inset-4 rounded-full border-2 border-[#004D40]/25 dark:border-[#d946ef]/50 border-t-[#26c6da] dark:border-t-[#d946ef] border-r-transparent animate-spin-slow shadow-[0_0_24px_rgba(38,198,218,0.2)] dark:shadow-[0_0_28px_rgba(217,70,239,0.3)]" />

        {/* Bouncing Center Icon */}
        <div className="w-20 h-20 rounded-3xl bg-white/80 dark:bg-white/10 backdrop-blur-xl border border-[#B2EBF2] dark:border-white/20 flex items-center justify-center shadow-2xl animate-bounce">
          <Music4 className="w-10 h-10 text-[#004D40] dark:text-[#d946ef] drop-shadow" />
        </div>
      </div>

      {/* Brand Identity */}
      <div className="text-center space-y-2 z-10 px-6">
        <h1 className="text-4xl sm:text-5xl font-black tracking-[0.22em] bg-gradient-to-r from-[#004D40] via-[#26c6da] to-[#00796B] dark:from-[#d946ef] dark:via-white dark:to-[#22d3ee] bg-clip-text text-transparent">
          HARMONIX
        </h1>
        <p className="text-xs font-bold tracking-[0.35em] text-[#004D40]/75 dark:text-white/75 uppercase">
          FEEL THE BEATS
        </p>
      </div>

      {/* Footer Attribution */}
      <div className="absolute bottom-10 inset-x-0 text-center z-10">
        <span className="text-[10px] font-mono font-bold tracking-[0.28em] text-[#004D40]/60 dark:text-[#22d3ee]/75 uppercase">
          POWERED BY ATHER-X PRO
        </span>
      </div>
    </div>
  );
};
