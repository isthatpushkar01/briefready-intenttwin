import { useEffect, useRef, useState } from 'react';
import type { ReactNode, MouseEvent, HTMLAttributes } from 'react';
import {
  AnimatePresence,
  motion,
  useInView,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import { Check, Loader2 } from 'lucide-react';

/* ─── Consistent Motion Tokens ────────────────────────────────────────────── */
export const SPRING_GENTLE = { type: 'spring' as const, stiffness: 320, damping: 30, mass: 0.9 };
export const SPRING_SNAPPY = { type: 'spring' as const, stiffness: 420, damping: 28, mass: 0.7 };
export const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;
export const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

export const MOTION_TIMING = {
  button: 0.16,
  hover: 0.22,
  card: 0.28,
  page: 0.34,
  section: 0.56,
  hero: 0.92,
} as const;

function useCanUseFinePointer(): boolean {
  const [fine, setFine] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const fineMq = window.matchMedia('(pointer: fine)');
    const reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      const userReduced = document.documentElement.getAttribute('data-reduced-motion') === 'true';
      setFine(fineMq.matches && !reducedMq.matches && !userReduced);
    };
    update();
    fineMq.addEventListener?.('change', update);
    reducedMq.addEventListener?.('change', update);
    return () => {
      fineMq.removeEventListener?.('change', update);
      reducedMq.removeEventListener?.('change', update);
    };
  }, []);
  return fine;
}

/* ─── Page & Scroll Transitions ───────────────────────────────────────────── */
export function PageTransition({ children, routeKey }: { children: ReactNode; routeKey: string }) {
  return (
    <motion.div
      key={routeKey}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: MOTION_TIMING.page, ease: EASE_OUT_EXPO }}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedPage({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: MOTION_TIMING.page, ease: EASE_OUT_EXPO }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function RevealOnScroll({
  children,
  className = '',
  delay = 0,
  y = 14,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0.94, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{ duration: 0.44, delay, ease: EASE_OUT_EXPO }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerGrid({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 'some' }}
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: 0.05 } },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0.94, y: 12 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.36, ease: EASE_OUT_EXPO } },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* ─── Reading Progress Indicator ──────────────────────────────────────────── */
export function ReadingProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 260, damping: 32, restDelta: 0.001 });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX, transformOrigin: '0% 50%' }}
      className="fixed top-0 inset-x-0 h-[2.5px] z-[60] pointer-events-none bg-gradient-to-r from-navy via-primary to-sky-accent"
    />
  );
}

/* ─── Intelligent Ambient Backdrop ────────────────────────────────────────── */
interface AmbientBackdropProps {
  variant?: 'landing' | 'workspace';
}

/**
 * Layered mesh gradient + subtle dot grid + floating ambient blobs + subtle geometric nodes.
 * Desktop-only cursor lighting; calmer workspace mode keeps authenticated screens readable.
 */
export function AmbientBackdrop({ variant = 'workspace' }: AmbientBackdropProps) {
  const finePointer = useCanUseFinePointer();
  const [pos, setPos] = useState({ x: 50, y: 20 });

  useEffect(() => {
    if (!finePointer) return;
    let raf = 0;
    const handleMove = (e: globalThis.MouseEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        setPos({
          x: Math.round((e.clientX / window.innerWidth) * 100),
          y: Math.round((e.clientY / window.innerHeight) * 100),
        });
      });
    };
    window.addEventListener('mousemove', handleMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', handleMove);
      cancelAnimationFrame(raf);
    };
  }, [finePointer]);

  const isLanding = variant === 'landing';

  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
      <div className={`absolute inset-0 ${isLanding ? 'br-aurora-mesh' : 'br-aurora-workspace'}`} />
      <div className={`absolute inset-0 br-dot-grid ${isLanding ? 'opacity-60' : 'opacity-35'}`} />

      {/* Gentle compositor-only drifting depth orbs (hidden on very small mobile GPUs) */}
      {isLanding && (
        <>
          <div className="hidden sm:block absolute -top-28 -left-24 w-[440px] h-[440px] rounded-full bg-mint-accent/18 dark:bg-primary/10 blur-3xl br-blob-drift" />
          <div className="hidden sm:block absolute top-[22%] -right-28 w-[400px] h-[400px] rounded-full bg-sky-accent/14 dark:bg-sky-accent/8 blur-3xl br-blob-drift-slow" />
          <svg
            className="hidden md:block absolute inset-x-0 top-0 w-full h-[640px] opacity-[0.26] dark:opacity-[0.2]"
            viewBox="0 0 1440 640"
            fill="none"
            preserveAspectRatio="xMidYMin slice"
          >
            <path
              d="M120 120 L380 210 L620 110 L960 240 L1290 130"
              stroke="url(#brNetLine)"
              strokeWidth="1"
              className="br-flow-dash"
            />
            <path
              d="M240 420 L540 310 L860 390 L1180 260"
              stroke="url(#brNetLine)"
              strokeWidth="1"
              strokeDasharray="4 6"
            />
            {[
              [120, 120],
              [380, 210],
              [620, 110],
              [960, 240],
              [1290, 130],
              [240, 420],
              [540, 310],
              [860, 390],
              [1180, 260],
            ].map(([cx, cy], idx) => (
              <g key={idx}>
                <circle cx={cx} cy={cy} r="3" fill="#0D9488" fillOpacity="0.45" />
                <circle cx={cx} cy={cy} r="8" stroke="#14B8A6" strokeOpacity="0.18" />
              </g>
            ))}
            <defs>
              <linearGradient id="brNetLine" x1="120" y1="120" x2="1290" y2="380" gradientUnits="userSpaceOnUse">
                <stop stopColor="#0D9488" stopOpacity="0.4" />
                <stop offset="0.5" stopColor="#38BDF8" stopOpacity="0.35" />
                <stop offset="1" stopColor="#14B8A6" stopOpacity="0.18" />
              </linearGradient>
            </defs>
          </svg>
        </>
      )}

      {/* Desktop cursor ambient spotlight */}
      {finePointer && (
        <div
          className="absolute inset-0 transition-opacity duration-500"
          style={{
            background: `radial-gradient(${isLanding ? '560px' : '420px'} circle at ${pos.x}% ${pos.y}%, rgba(20, 184, 166, ${isLanding ? '0.09' : '0.045'}), transparent 62%)`,
          }}
        />
      )}
    </div>
  );
}

/* ─── Interactive Buttons ─────────────────────────────────────────────────── */
interface RippleButtonProps {
  children: ReactNode;
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  className?: string;
  title?: string;
  ariaLabel?: string;
}

export function ActionButton({
  children,
  onClick,
  type = 'button',
  disabled = false,
  className = '',
  title,
  ariaLabel,
}: RippleButtonProps) {
  return (
    <motion.button
      type={type}
      disabled={disabled}
      title={title}
      aria-label={ariaLabel}
      onClick={onClick}
      whileHover={disabled ? undefined : { y: -1 }}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      transition={{ duration: MOTION_TIMING.button, ease: EASE_OUT_EXPO }}
      className={`cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      {children}
    </motion.button>
  );
}

interface AnimatedButtonProps extends RippleButtonProps {
  variant?: 'primary' | 'secondary' | 'ghost';
  loading?: boolean;
  success?: boolean;
  successText?: string;
}

export function AnimatedButton({
  children,
  onClick,
  type = 'button',
  disabled = false,
  loading = false,
  success = false,
  successText,
  variant = 'primary',
  className = '',
  title,
  ariaLabel,
}: AnimatedButtonProps) {
  const base =
    variant === 'primary'
      ? 'br-btn-liquid bg-gradient-to-r from-navy via-primary-dark to-primary text-white shadow-[var(--shadow-glow-teal)]'
      : variant === 'secondary'
        ? 'bg-surface-card text-navy border border-outline hover:border-primary/50 hover:bg-mint-tint/45 shadow-xs'
        : 'text-on-surface-muted hover:text-navy hover:bg-surface-subtle';

  return (
    <motion.button
      type={type}
      disabled={disabled || loading}
      title={title}
      aria-label={ariaLabel}
      onClick={onClick}
      whileHover={disabled || loading ? undefined : { y: -1.5 }}
      whileTap={disabled || loading ? undefined : { scale: 0.97 }}
      transition={{ duration: MOTION_TIMING.button, ease: EASE_OUT_EXPO }}
      className={`inline-flex items-center justify-center gap-2 font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-55 ${base} ${className}`}
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
      ) : success ? (
        <motion.span
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={SPRING_SNAPPY}
          className="inline-flex items-center gap-1.5"
        >
          <Check className="w-4 h-4 text-mint-accent shrink-0" />
          {successText || children}
        </motion.span>
      ) : (
        children
      )}
    </motion.button>
  );
}

/**
 * Subtle magnetic pull on desktop fine pointers only (max ±5px so it never flees pointer).
 */
export function MagneticButton({
  children,
  onClick,
  type = 'button',
  disabled = false,
  className = '',
  strength = 0.14,
  title,
  ariaLabel,
}: RippleButtonProps & { strength?: number }) {
  const ref = useRef<HTMLButtonElement>(null);
  const finePointer = useCanUseFinePointer();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 320, damping: 24 });
  const springY = useSpring(y, { stiffness: 320, damping: 24 });

  const handleMove = (e: MouseEvent<HTMLButtonElement>) => {
    if (!finePointer || disabled || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = Math.max(-5, Math.min(5, (e.clientX - (rect.left + rect.width / 2)) * strength));
    const dy = Math.max(-4, Math.min(4, (e.clientY - (rect.top + rect.height / 2)) * strength));
    x.set(dx);
    y.set(dy);
  };

  const handleLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={disabled}
      title={title}
      aria-label={ariaLabel}
      onClick={onClick}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{ x: springX, y: springY }}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      className={`cursor-pointer disabled:cursor-not-allowed disabled:opacity-55 ${className}`}
    >
      {children}
    </motion.button>
  );
}

/* ─── Cards & Surfaces ────────────────────────────────────────────────────── */
export function AnimatedCard({
  children,
  className = '',
  hoverLift = true,
}: {
  children: ReactNode;
  className?: string;
  hoverLift?: boolean;
}) {
  return (
    <motion.div
      whileHover={hoverLift ? { y: -3 } : undefined}
      transition={{ duration: MOTION_TIMING.card, ease: EASE_OUT_EXPO }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface SpotlightCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  className?: string;
  tilt?: boolean;
}

/**
 * Interactive card with desktop radial spotlight hover glow and optional subtle 3D tilt.
 * Automatically disables tilt/spotlight on touch devices & reduced-motion.
 */
export function SpotlightCard({
  children,
  className = '',
  tilt = false,
  onMouseMove,
  onMouseLeave,
  ...rest
}: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const finePointer = useCanUseFinePointer();
  const [spot, setSpot] = useState({ x: 50, y: 50, active: false });

  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [tilt ? 3.5 : 0, tilt ? -3.5 : 0]), {
    stiffness: 260,
    damping: 24,
  });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [tilt ? -3.5 : 0, tilt ? 3.5 : 0]), {
    stiffness: 260,
    damping: 24,
  });

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    if (finePointer && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      setSpot({ x: px * 100, y: py * 100, active: true });
      if (tilt) {
        mx.set(px - 0.5);
        my.set(py - 0.5);
      }
    }
    onMouseMove?.(e);
  };

  const handleLeave = (e: MouseEvent<HTMLDivElement>) => {
    setSpot((s) => ({ ...s, active: false }));
    mx.set(0);
    my.set(0);
    onMouseLeave?.(e);
  };

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={tilt && finePointer ? { rotateX: rx, rotateY: ry, transformPerspective: 900 } : undefined}
      whileHover={finePointer ? { y: -2 } : undefined}
      transition={{ duration: MOTION_TIMING.hover, ease: EASE_OUT_EXPO }}
      className={`relative overflow-hidden ${className}`}
      {...(rest as Record<string, unknown>)}
    >
      {finePointer && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: spot.active ? 1 : 0,
            background: `radial-gradient(280px circle at ${spot.x}% ${spot.y}%, rgba(20, 184, 166, 0.14), transparent 70%)`,
          }}
        />
      )}
      <div className="relative z-10 h-full">{children}</div>
    </motion.div>
  );
}

export function AnimatedBorder({
  children,
  className = '',
  innerClassName = '',
}: {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
}) {
  return (
    <div className={`p-[1.5px] br-gradient-border ${className}`}>
      <div className={innerClassName}>{children}</div>
    </div>
  );
}

/* ─── Typography, Numbers & Decorative Elements ───────────────────────────── */
export function GradientText({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <span className={`br-gradient-text ${className}`}>{children}</span>;
}

export function AnimatedCounter({
  value,
  suffix = '',
  prefix = '',
  duration = 750,
  className = '',
}: {
  value: number;
  suffix?: string;
  prefix?: string;
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-20px' });
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (!inView) return;
    const reduced =
      document.documentElement.getAttribute('data-reduced-motion') === 'true' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setDisplay(value);
      return;
    }

    const start = performance.now();
    const from = 0;
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (value - from) * eased));
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, value, duration]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {prefix}
      {display.toLocaleString()}
      {suffix}
    </span>
  );
}

export function FloatingElement({
  children,
  className = '',
  distance = 6,
  duration = 4.6,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  distance?: number;
  duration?: number;
  delay?: number;
}) {
  return (
    <motion.div
      animate={{ y: [-distance / 2, distance / 2, -distance / 2] }}
      transition={{ duration, delay, repeat: Infinity, ease: 'easeInOut' }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* ─── Modal & Tooltip ─────────────────────────────────────────────────────── */
export function AnimatedModal({
  open,
  onClose,
  children,
  className = '',
  ariaLabel = 'Dialog',
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-deep/50 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
            onClick={(e) => e.stopPropagation()}
            className={className}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function AnimatedTooltip({
  label,
  children,
  className = '',
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <span
      className={`relative inline-flex ${className}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      <AnimatePresence>
        {open && (
          <motion.span
            role="tooltip"
            initial={{ opacity: 0, y: 4, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 2, scale: 0.95 }}
            transition={{ duration: 0.14 }}
            className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap px-2.5 py-1 rounded-lg bg-navy-deep text-white text-[11px] font-medium shadow-md z-50"
          >
            {label}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

/* ─── Domain Signature Animations ─────────────────────────────────────────── */
export function AnimatedWaveform({
  active = false,
  bars = 7,
  colorClass = 'bg-primary',
  className = '',
}: {
  active?: boolean;
  bars?: number;
  colorClass?: string;
  className?: string;
}) {
  return (
    <div className={`inline-flex items-center gap-[3px] h-5 ${className}`} aria-hidden="true">
      {Array.from({ length: bars }).map((_, idx) => {
        const restHeight = 28 + ((idx * 17) % 30);
        const peakHeight = 62 + ((idx * 23) % 36);
        return (
          <motion.span
            key={idx}
            className={`w-[3px] rounded-full ${colorClass}`}
            animate={
              active
                ? { height: [`${restHeight}%`, `${peakHeight}%`, `${restHeight}%`] }
                : { height: `${Math.max(22, restHeight * 0.72)}%` }
            }
            transition={
              active
                ? {
                    duration: 0.75 + (idx % 3) * 0.18,
                    repeat: Infinity,
                    delay: idx * 0.06,
                    ease: 'easeInOut',
                  }
                : { duration: 0.25 }
            }
          />
        );
      })}
    </div>
  );
}

export function DocumentScanner({
  active = true,
  children,
  className = '',
}: {
  active?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`relative overflow-hidden ${className}`}>
      {children}
      {active && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[3px] br-scan-line z-10"
        />
      )}
    </div>
  );
}

export function SuccessAnimation({
  visible,
  label,
  className = '',
}: {
  visible: boolean;
  label?: string;
  className?: string;
}) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, scale: 0.88, y: 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92 }}
          transition={SPRING_SNAPPY}
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-confirmed-bg text-on-confirmed-bg border border-confirmed/30 text-xs font-semibold ${className}`}
        >
          <span className="relative flex items-center justify-center w-4 h-4 rounded-full bg-confirmed text-white">
            <Check className="w-3 h-3" strokeWidth={3} />
          </span>
          {label && <span>{label}</span>}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ─── Animated Empty & Error Illustrations ────────────────────────────────── */
export function EmptyStateIllustration({
  variant = 'document',
}: {
  variant?: 'document' | 'checklist' | 'bell' | 'disconnected' | 'warning';
}) {
  return (
    <motion.div
      aria-hidden="true"
      animate={
        variant === 'bell'
          ? { rotate: [0, -6, 6, -3, 0] }
          : { y: [0, -4, 0] }
      }
      transition={{ duration: variant === 'bell' ? 4.2 : 3.8, repeat: Infinity, ease: 'easeInOut' }}
      className="mx-auto w-20 h-20 rounded-2xl bg-gradient-to-br from-mint-tint via-surface-card to-sky-soft/60 border border-outline shadow-xs flex items-center justify-center"
    >
      {variant === 'document' && (
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
          <rect x="8" y="5" width="24" height="30" rx="5" fill="var(--color-surface-card)" stroke="var(--color-primary)" strokeWidth="1.8" />
          <path d="M14 14H26M14 20H23M14 26H19" stroke="var(--color-outline-strong)" strokeWidth="2" strokeLinecap="round" />
          <circle cx="29" cy="30" r="6" fill="var(--color-primary)" />
          <path d="M29 27.5V32.5M26.5 30H31.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      )}
      {variant === 'checklist' && (
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
          <rect x="7" y="6" width="26" height="28" rx="6" fill="var(--color-surface-card)" stroke="var(--color-confirmed)" strokeWidth="1.8" />
          <path d="M13 15L15.2 17.2L19.5 12.8M13 24L15.2 26.2L19.5 21.8" stroke="var(--color-confirmed)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M22.5 15H27.5M22.5 24H27.5" stroke="var(--color-outline-strong)" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )}
      {variant === 'bell' && (
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
          <path d="M20 7C14.5 7 11 11.2 11 16.5V22L8 26.5H32L29 22V16.5C29 11.2 25.5 7 20 7Z" fill="var(--color-surface-card)" stroke="var(--color-primary)" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M17 29.5C17.6 31.2 18.7 32.2 20 32.2C21.3 32.2 22.4 31.2 23 29.5" stroke="var(--color-primary)" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="29" cy="11" r="3" fill="var(--color-mint-accent)" />
        </svg>
      )}
      {variant === 'disconnected' && (
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
          <circle cx="11" cy="20" r="5" fill="var(--color-surface-card)" stroke="var(--color-unclear)" strokeWidth="1.8" />
          <circle cx="29" cy="20" r="5" fill="var(--color-surface-card)" stroke="var(--color-primary)" strokeWidth="1.8" />
          <path d="M16 20H18.5M21.5 20H24" stroke="var(--color-unclear)" strokeWidth="2" strokeLinecap="round" strokeDasharray="2 3" />
          <path d="M20 13V16M20 24V27" stroke="var(--color-outline-strong)" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      )}
      {variant === 'warning' && (
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
          <rect x="8" y="6" width="22" height="28" rx="4.5" fill="var(--color-surface-card)" stroke="var(--color-missing)" strokeWidth="1.8" />
          <path d="M14 14H24M14 20H20" stroke="var(--color-outline-strong)" strokeWidth="2" strokeLinecap="round" />
          <circle cx="28" cy="28" r="7" fill="var(--color-missing)" />
          <path d="M28 24.5V28.5M28 31.2H28.01" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )}
    </motion.div>
  );
}
