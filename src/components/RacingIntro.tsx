import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ShelbyLogo } from './ShelbyLogo';

interface RacingIntroProps {
  onComplete: () => void;
}

const RPM_SEGMENTS = 14;

export function RacingIntro({ onComplete }: RacingIntroProps) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const exitTimer = window.setTimeout(() => setExiting(true), 1650);
    const doneTimer = window.setTimeout(() => onComplete(), 2200);
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  return (
    <motion.div
      onClick={onComplete}
      initial={{ x: 0, opacity: 1 }}
      animate={exiting ? { x: '100%', opacity: 0 } : { x: 0, opacity: 1 }}
      transition={{ duration: 0.55, ease: [0.76, 0, 0.24, 1] }}
      className="fixed inset-0 z-50 bg-[#050507] flex flex-col items-center justify-center overflow-hidden select-none cursor-pointer"
    >
      {/* Phase 1 (0–0.7s): Twin Racing Headlights Flare */}
      <motion.div
        initial={{ opacity: 0, scale: 0.5 }}
        animate={{ opacity: [0, 0.9, 0.35], scale: [0.5, 1.25, 1.5] }}
        transition={{ duration: 0.7, ease: 'easeOut' }}
        className="pointer-events-none absolute flex items-center justify-center gap-44 sm:gap-72"
      >
        <div className="h-24 w-40 rounded-full bg-white/25 blur-[45px]" />
        <div className="h-24 w-40 rounded-full bg-white/25 blur-[45px]" />
      </motion.div>

      {/* Sweeping Horizontal Speed Lines */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {[18, 34, 50, 66, 82].map((top, idx) => (
          <motion.div
            key={top}
            initial={{ x: '-100%', opacity: 0 }}
            animate={{ x: '200%', opacity: [0, 0.7, 0] }}
            transition={{ duration: 0.65, delay: idx * 0.07, ease: 'easeInOut' }}
            style={{ top: `${top}%` }}
            className="absolute left-0 h-[1.5px] w-1/2 bg-gradient-to-r from-transparent via-zinc-300/60 to-transparent"
          />
        ))}
      </div>

      {/* Dual Red & Silver Racing Stripes Shooting Across */}
      <motion.div
        initial={{ x: '-120%', opacity: 0.9 }}
        animate={{ x: '130%', opacity: [0.9, 1, 0] }}
        transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute inset-y-0 w-24 -skew-x-12 flex gap-2"
      >
        <div className="w-4 h-full bg-gradient-to-b from-transparent via-[#e50914] to-transparent" />
        <div className="w-2 h-full bg-gradient-to-b from-transparent via-zinc-200 to-transparent" />
        <div className="w-4 h-full bg-gradient-to-b from-transparent via-[#e50914] to-transparent" />
      </motion.div>

      {/* Phase 2 (0.7–1.6s): Shelby Cobra Emblem + Typography + Digital RPM Rev-Bar */}
      <motion.div
        initial={{ opacity: 0, scale: 0.82 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, delay: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 flex flex-col items-center gap-4 px-4"
      >
        <div className="relative">
          <div className="absolute inset-0 rounded-full bg-[#e50914]/25 blur-2xl" />
          <ShelbyLogo className="h-36 w-36 relative" />
        </div>

        <div className="text-center space-y-1">
          <motion.h1
            initial={{ letterSpacing: '0.45em', opacity: 0 }}
            animate={{ letterSpacing: '0.22em', opacity: 1 }}
            transition={{ duration: 0.55, delay: 0.72, ease: 'easeOut' }}
            className="text-3xl sm:text-5xl font-black italic tracking-[0.22em] text-transparent bg-clip-text bg-gradient-to-r from-zinc-100 via-zinc-300 to-zinc-100"
          >
            SHELBY
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.92 }}
            className="text-[11px] font-mono uppercase tracking-[0.35em] text-[#e50914]"
          >
            DSA EDITION
          </motion.p>
        </div>

        {/* Digital RPM Rev-Bar Sweeping to Redline */}
        <div className="mt-2 w-60 sm:w-72 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500">
            <span>0 RPM</span>
            <span className="text-[#e50914] font-semibold">REDLINE 9.0K</span>
          </div>
          <div className="grid grid-cols-14 gap-1 p-1.5 rounded-lg bg-zinc-950/90 border border-zinc-800">
            {Array.from({ length: RPM_SEGMENTS }).map((_, i) => {
              const isRedline = i >= 10;
              const isAmber = i >= 7 && i < 10;
              const colorCls = isRedline
                ? 'bg-[#e50914] shadow-[0_0_8px_rgba(229,9,20,0.8)]'
                : isAmber
                  ? 'bg-amber-400'
                  : 'bg-zinc-200';
              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0.12 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.08, delay: 0.65 + i * 0.045 }}
                  className={`h-2.5 rounded-xs ${colorCls}`}
                />
              );
            })}
          </div>
        </div>
      </motion.div>

      <span className="absolute bottom-6 text-[11px] font-mono text-zinc-500 tracking-wider">
        Click anywhere to skip
      </span>
    </motion.div>
  );
}
