import { motion } from 'framer-motion';
import { Check, AlertCircle, Pause, Loader2, Mic, Volume2, AudioLines, MicOff } from 'lucide-react';
import type { ClaraState } from '../types';

interface ClaraOrbProps {
  state: ClaraState;
  audioLevel?: number;
  audioBins?: number[];
  size?: 'sm' | 'md' | 'lg';
  muted?: boolean;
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
    core: 'from-navy via-primary to-teal-300',
    ring: 'border-primary/28',
    glow: 'shadow-[0_0_30px_rgba(20,184,166,0.3)]',
    label: 'Idle',
  },
  connecting: {
    core: 'from-sky-500 via-primary to-cyan-300',
    ring: 'border-sky-400/45',
    glow: 'shadow-[0_0_34px_rgba(56,189,248,0.38)]',
    label: 'Connecting',
  },
  listening: {
    core: 'from-emerald-500 via-teal-400 to-cyan-300',
    ring: 'border-emerald-400/60',
    glow: 'shadow-[0_0_46px_rgba(16,185,129,0.48)]',
    label: 'Listening',
  },
  processing: {
    core: 'from-navy via-indigo-500 to-teal-400',
    ring: 'border-primary/50',
    glow: 'shadow-[0_0_38px_rgba(99,102,241,0.38)]',
    label: 'Processing',
  },
  speaking: {
    core: 'from-teal-400 via-primary to-sky-300',
    ring: 'border-teal-300/65',
    glow: 'shadow-[0_0_48px_rgba(45,212,191,0.52)]',
    label: 'Speaking',
  },
  paused: {
    core: 'from-slate-500 via-teal-700 to-slate-600',
    ring: 'border-slate-400/35',
    glow: 'shadow-[0_0_16px_rgba(100,116,139,0.25)]',
    label: 'Paused',
  },
  success: {
    core: 'from-emerald-500 via-confirmed to-teal-300',
    ring: 'border-confirmed/60',
    glow: 'shadow-[0_0_40px_rgba(16,185,129,0.5)]',
    label: 'Confirmed',
  },
  error: {
    core: 'from-rose-500 via-missing to-amber-500',
    ring: 'border-missing/60',
    glow: 'shadow-[0_0_34px_rgba(239,68,68,0.42)]',
    label: 'Attention',
  },
};

const CADENCE_PHASES = [0.45, 0.82, 0.6, 1.0, 0.72, 0.92, 0.55, 0.95, 0.68, 0.84, 0.5, 0.66];

export function ClaraOrb({
  state,
  audioLevel = 0,
  audioBins = [],
  size = 'md',
  muted = false,
}: ClaraOrbProps) {
  const palette = muted ? STATE_PALETTE.paused : STATE_PALETTE[state];
  const activeAudio = !muted && (state === 'listening' || state === 'speaking');
  const hasMeasuredBins = !muted && audioBins.length >= 12 && audioBins.some((b) => b > 0.01);
  const usingCadenceAnim = !muted && state === 'speaking' && !hasMeasuredBins;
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
        {/* Soft ambient aura breathing behind orb */}
        <motion.div
          animate={
            activeAudio
              ? { scale: [0.95, 1.18, 0.95], opacity: [0.35, 0.65, 0.35] }
              : { scale: 1, opacity: muted ? 0.12 : 0.25 }
          }
          transition={{ duration: state === 'listening' ? 1.8 : 2.6, repeat: Infinity, ease: 'easeInOut' }}
          className={`pointer-events-none absolute inset-0 rounded-full bg-gradient-to-br ${palette.core} blur-xl`}
        />

        {/* Outer concentric wave ring */}
        <motion.div
          animate={{
            scale: hasMeasuredBins
              ? 1 + clampedLevel * 0.36
              : usingCadenceAnim
                ? [1, 1.16, 1.05, 1.2, 1]
                : state === 'connecting' || state === 'processing'
                  ? [1, 1.09, 1]
                  : 1,
            opacity: hasMeasuredBins
              ? 0.55 + clampedLevel * 0.35
              : usingCadenceAnim
                ? [0.45, 0.82, 0.52, 0.88, 0.45]
                : muted
                  ? 0.2
                  : 0.38,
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

        {/* Middle orbiting dashed ring */}
        <motion.div
          animate={{
            scale: hasMeasuredBins ? 1 + clampedLevel * 0.22 : usingCadenceAnim ? [1, 1.08, 1] : 1,
            rotate: state === 'processing' || state === 'connecting' ? 360 : 0,
          }}
          transition={
            state === 'processing' || state === 'connecting'
              ? { duration: 3.6, repeat: Infinity, ease: 'linear' }
              : usingCadenceAnim
                ? { duration: 1.1, repeat: Infinity, ease: 'easeInOut' }
                : { duration: 0.1, ease: 'linear' }
          }
          className={`absolute inset-3 rounded-full border border-dashed ${palette.ring}`}
        />

        {/* Layered liquid glass sphere */}
        <motion.div
          animate={{
            scale: usingCadenceAnim ? [1, 1.06, 1.01, 1.05, 1] : coreScale,
          }}
          transition={
            usingCadenceAnim
              ? { duration: 1.2, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 0.08, ease: 'easeOut' }
          }
          className={`relative ${dims} rounded-full bg-gradient-to-br ${palette.core} ${palette.glow} flex items-center justify-center overflow-hidden border border-white/45`}
        >
          {/* Rotating internal mint-glass swirl */}
          <div
            aria-hidden="true"
            className={`absolute -inset-2 rounded-full bg-[conic-gradient(from_120deg,transparent_0%,rgba(255,255,255,0.34)_24%,rgba(94,234,212,0.42)_48%,transparent_72%)] ${
              muted ? '' : 'br-orb-spin'
            }`}
          />
          {/* Specular highlight & inner depth shadow */}
          <div className="absolute -top-2 -left-2 w-2/3 h-2/3 rounded-full bg-white/40 blur-md pointer-events-none" />
          <div className="absolute bottom-1 right-1 w-1/2 h-1/2 rounded-full bg-navy-deep/25 blur-md pointer-events-none" />

          {/* Center state glyph */}
          <div className="relative z-10 text-white drop-shadow-sm">
            {muted ? (
              <MicOff className={size === 'sm' ? 'w-4 h-4' : 'w-6 h-6'} />
            ) : state === 'listening' ? (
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
              <AudioLines className={size === 'sm' ? 'w-4 h-4' : 'w-6 h-6'} />
            )}
          </div>
        </motion.div>
      </div>

      {/* Measured mic waveform or gentle TTS cadence bars */}
      {size !== 'sm' && (
        <div className="h-5 flex items-center justify-center gap-1" aria-hidden="true">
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
                      muted
                        ? 'bg-outline-strong/50'
                        : state === 'error'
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
