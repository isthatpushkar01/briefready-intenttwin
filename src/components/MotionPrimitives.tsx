import { useEffect, useState } from 'react';
import type { ReactNode, MouseEvent } from 'react';
import { motion } from 'framer-motion';

export const SPRING_GENTLE = { type: 'spring' as const, stiffness: 320, damping: 30, mass: 0.9 };
export const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

export function PageTransition({ children, routeKey }: { children: ReactNode; routeKey: string }) {
  return (
    <motion.div
      key={routeKey}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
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
      viewport={{ once: true, margin: '-40px' }}
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: 0.06 } },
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
        hidden: { opacity: 0, y: 14 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.36, ease: EASE_OUT_EXPO } },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Ambient light-mode aurora + dotted grid + subtle desktop cursor spotlight.
 * Automatically disables pointer spotlight on touch devices or reduced-motion.
 */
export function AmbientBackdrop() {
  const [pos, setPos] = useState({ x: 50, y: 20 });
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reduced) return;
    setEnabled(true);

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
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
      <div className="absolute inset-0 br-aurora-mesh" />
      <div className="absolute inset-0 br-dot-grid opacity-55" />
      {enabled && (
        <div
          className="absolute inset-0 transition-opacity duration-500"
          style={{
            background: `radial-gradient(520px circle at ${pos.x}% ${pos.y}%, rgba(20, 184, 166, 0.08), transparent 60%)`,
          }}
        />
      )}
    </div>
  );
}

interface RippleButtonProps {
  children: ReactNode;
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  className?: string;
  title?: string;
  ariaLabel?: string;
}

/**
 * Interactive button with subtle press scale & gentle magnetic lift (never flees pointer).
 */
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
      transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
      className={`cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      {children}
    </motion.button>
  );
}
