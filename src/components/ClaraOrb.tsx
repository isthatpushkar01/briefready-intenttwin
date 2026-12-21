import { motion } from 'framer-motion';
import { Check, AlertCircle, Pause, Loader2, Mic, Volume2, Sparkles } from 'lucide-react';
import type { ClaraState } from '../types';

interface ClaraOrbProps {
  state: ClaraState;
  audioLevel?: number;
  audioBins?: number[];
  size?: 'sm' | 'md' | 'lg';
}

const STATE_PALETTE: Record<
  ClaraState,
  {
    core: string;
    ring: string;
    glow: string;
    label: string;
  }
> = {
  idle: {
    core: 'from-primary via-teal-400 to-emerald-400',
    ring: 'border-primary/25',
    glow: 'shadow-[0_0_28px_rgba(20,184,166,0.28)]',
    label: 'Idle',
  },
  connecting: {
    core: 'from-sky-400 via-primary to-teal-400',
    ring: 'border-sky-400/40',
    glow: 'shadow-[0_0_32px_rgba(56,189,248,0.35)]',
    label: 'Connecting',
  },
  listening: {
    core: 'from-emerald-400 via-teal-400 to-cyan-400',
    ring: 'border-emerald-400/55',
    glow: 'shadow-[0_0_40px_rgba(16,185,129,0.45)]',
    label: 'Listening',
  },
  processing: {
    core: 'from-indigo-400 via-primary to-teal-400',
    ring: 'border-primary/45',
    glow: 'shadow-[0_0_34px_rgba(99,102,241,0.35)]',
    label: 'Processing',
  },
  speaking: {
    core: 'from-teal-300 via-primary to-sky-400',
    ring: 'border-teal-400/55',
    glow: 'shadow-[0_0_42px_rgba(20,184,166,0.5)]',
    label: 'Speaking',
  },
  paused: {
    core: 'from-slate-400 via-teal-600 to-slate-500',
    ring: 'border-slate-400/35',
    glow: 'shadow-[0_0_16px_rgba(100,116,139,0.25)]',
    label: 'Paused',
  },
  success: {
    core: 'from-emerald-400 via-confirmed to-teal-400',
    ring: 'border-confirmed/55',
    glow: 'shadow-[0_0_36px_rgba(16,185,129,0.48)]',
    label: 'Confirmed',
  },
  error: {
    core: 'from-rose-400 via-missing to-amber-500',
    ring: 'border-missing/55',
    glow: 'shadow-[0_0_32px_rgba(239,68,68,0.4)]',
    label: 'Attention',
  },
};

// Gentle phase offsets for browser TTS cadence indicator (only shown when raw audio bins are unavailable)
const CADENCE_PHASES = [0.45, 0.8, 0.6, 1.0, 0.72, 0.9, 0.55, 0.95, 0.68, 0.82, 0.5, 0.62];

export function ClaraOrb({ state, audioLevel = 0, audioBins = [], size = 'md' }: ClaraOrbProps) {
  const palette = STATE_PALETTE[state];
  const activeAudio = state === 'listening' || state === 'speaking';
  const hasMeasuredBins = audioBins.length >= 12 && audioBins.some((b) => b > 0.01);
  const usingCadenceAnim = state === 'speaking' && !hasMeasuredBins;
  const clampedLevel = activeAudio ? Math.min(1, Math.max(0, audioLevel)) : 0;

  const dims =
    size === 'sm'
      ? 'w-11 h-11'
      : size === 'lg'
        ? 'w-28 h-28'
        : 'w-20 h-20';

  const coreScale = hasMeasuredBins ? 1 + clampedLevel * 0.16 : 1;
  const bars = hasMeasuredBins ? audioBins.slice(0, 12) : new Array(12).fill(0);

  return (
    <div className="flex flex-col items-center gap-2.5 select-none">
      <div className={`relative flex items-center justify-center ${size === 'sm' ? 'w-14 h-14' : size === 'lg' ? 'w-36 h-36' : 'w-28 h-28'}`}>
        {/* Outer reactive ring */}
        <motion.div
          animate={{
            scale: hasMeasuredBins
              ? 1 + clampedLevel * 0.34
              : usingCadenceAnim
                ? [1, 1.14, 1.04, 1.18, 1]
                : state === 'connecting' || state === 'processing'
                  ? [1, 1.08, 1]
                  : 1,
            opacity: hasMeasuredBins
              ? 0.55 + clampedLevel * 0.35
              : usingCadenceAnim
                ? [0.45, 0.8, 0.55, 0.85, 0.45]
                : 0.35,
          }}
          transition={
            hasMeasuredBins
              ? { duration: 0.08, ease: 'linear' }
              : usingCadenceAnim
                ? { duration: 1.4, repeat: Infinity, ease: 'easeInOut' }
                : { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
          }
          className={`absolute inset-1 rounded-full border-2 ${palette.ring}`}
        />

        {/* Middle soft halo */}
        <motion.div
          animate={{
            scale: hasMeasuredBins ? 1 + clampedLevel * 0.22 : usingCadenceAnim ? [1, 1.08, 1] : 1,
            rotate: state === 'processing' || state === 'connecting' ? 360 : 0,
          }}
          transition={
            state === 'processing' || state === 'connecting'
              ? { duration: 4, repeat: Infinity, ease: 'linear' }
              : usingCadenceAnim
                ? { duration: 1.1, repeat: Infinity, ease: 'easeInOut' }
                : { duration: 0.1, ease: 'linear' }
          }
          className={`absolute inset-3 rounded-full border border-dashed ${palette.ring}`}
        />

        {/* Glass liquid orb */}
        <motion.div
          animate={{
            scale: usingCadenceAnim ? [1, 1.06, 1.01, 1.05, 1] : coreScale,
          }}
          transition={
            usingCadenceAnim
              ? { duration: 1.2, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 0.08, ease: 'easeOut' }
          }
          className={`relative ${dims} rounded-full bg-gradient-to-br ${palette.core} ${palette.glow} flex items-center justify-center overflow-hidden border border-white/40`}
        >
          {/* Specular glass reflection */}
          <div className="absolute -top-2 -left-2 w-2/3 h-2/3 rounded-full bg-white/35 blur-md pointer-events-none" />
          <div className="absolute bottom-1 right-1 w-1/2 h-1/2 rounded-full bg-black/15 blur-md pointer-events-none" />

          {/* Center state glyph */}
          <div className="relative z-10 text-white drop-shadow-sm">
            {state === 'listening' ? (
              <Mic className={size === 'sm' ? 'w-4 h-4' : 'w-7 h-7'} />
            ) : state === 'speaking' ? (
              <Volume2 className={size === 'sm' ? 'w-4 h-4' : 'w-7 h-7'} />
            ) : state === 'processing' || state === 'connecting' ? (
              <Loader2 className={`${size === 'sm' ? 'w-4 h-4' : 'w-7 h-7'} animate-spin`} />
            ) : state === 'paused' ? (
              <Pause className={size === 'sm' ? 'w-4 h-4' : 'w-6 h-6'} />
            ) : state === 'success' ? (
              <Check className={size === 'sm' ? 'w-4 h-4' : 'w-7 h-7'} />
            ) : state === 'error' ? (
              <AlertCircle className={size === 'sm' ? 'w-4 h-4' : 'w-7 h-7'} />
            ) : (
              <Sparkles className={size === 'sm' ? 'w-4 h-4' : 'w-6 h-6'} />
            )}
          </div>
        </motion.div>
      </div>

      {/* Measured mic waveform while listening; smooth lifecycle pulse while browser TTS is speaking */}
      {size !== 'sm' && (
        <div
          className="h-5 flex items-center justify-center gap-1"
          aria-hidden="true"
        >
          {usingCadenceAnim
            ? CADENCE_PHASES.map((peak, idx) => (
                <motion.span
                  key={idx}
                  animate={{ height: [5, Math.round(6 + peak * 14), 5] }}
                  transition={{
                    duration: 0.65 + (idx % 3) * 0.14,
                    repeat: Infinity,
                    ease: 'easeInOut',
                    delay: idx * 0.05,
                  }}
                  className="w-1 rounded-full bg-primary"
                />
              ))
            : bars.map((val, idx) => {
                const heightPx = activeAudio ? Math.max(4, Math.round(4 + Math.min(1, val) * 18)) : 4;
                return (
                  <span
                    key={idx}
                    style={{ height: `${heightPx}px` }}
                    className={`w-1 rounded-full transition-[height] duration-75 ${
                      state === 'error'
                        ? 'bg-missing/60'
                        : state === 'listening'
                          ? 'bg-emerald-500'
                          : state === 'speaking'
                            ? 'bg-primary'
                            : 'bg-outline-strong/60'
                    }`}
                  />
                );
              })}
        </div>
      )}
    </div>
  );
}
