import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { EASE_OUT_EXPO } from './MotionPrimitives';

const INTRO_SESSION_KEY = 'br_intro_seen_v1';

/**
 * Brief (~1.25s) first-visit-per-session cinematic logo formation.
 * Scattered fragments connect via teal lines into the BriefReady double-document mark.
 * Automatically bypassed under prefers-reduced-motion or user reduced-animation mode,
 * and clicking/pressing any key skips immediately.
 */
export function BrandIntro() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      const alreadySeen = window.sessionStorage.getItem(INTRO_SESSION_KEY) === 'true';
      const sysReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const userReduced = document.documentElement.getAttribute('data-reduced-motion') === 'true';
      if (alreadySeen || sysReduced || userReduced) return;

      setShow(true);
      window.sessionStorage.setItem(INTRO_SESSION_KEY, 'true');
      const timer = window.setTimeout(() => setShow(false), 1250);
      return () => window.clearTimeout(timer);
    } catch {
      // SessionStorage blocked; skip intro cleanly
    }
  }, []);

  useEffect(() => {
    if (!show) return;
    const dismiss = () => setShow(false);
    window.addEventListener('keydown', dismiss, { once: true });
    return () => window.removeEventListener('keydown', dismiss);
  }, [show]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          role="presentation"
          onClick={() => setShow(false)}
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.02 }}
          transition={{ duration: 0.34, ease: EASE_OUT_EXPO }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-surface cursor-pointer select-none"
        >
          <div className="relative flex flex-col items-center gap-5">
            {/* Soft radial teal glow */}
            <motion.div
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: [0, 0.75, 0.4], scale: [0.6, 1.15, 1] }}
              transition={{ duration: 1.05, ease: EASE_OUT_EXPO }}
              className="pointer-events-none absolute -top-10 w-44 h-44 rounded-full bg-mint-accent/30 blur-3xl"
            />

            {/* Assembling logo fragments -> BriefReady emblem */}
            <div className="relative w-20 h-20 flex items-center justify-center">
              {/* Connecting lines from scattered fragments */}
              <svg
                width="140"
                height="140"
                viewBox="0 0 140 140"
                fill="none"
                className="pointer-events-none absolute -inset-7"
                aria-hidden="true"
              >
                <motion.path
                  d="M16 26 L56 58"
                  stroke="#14B8A6"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: [0, 0.9, 0] }}
                  transition={{ duration: 0.65, ease: EASE_OUT_EXPO }}
                />
                <motion.path
                  d="M124 30 L84 58"
                  stroke="#38BDF8"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: [0, 0.9, 0] }}
                  transition={{ duration: 0.68, delay: 0.05, ease: EASE_OUT_EXPO }}
                />
                <motion.path
                  d="M22 114 L56 84"
                  stroke="#5EEAD4"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: [0, 0.85, 0] }}
                  transition={{ duration: 0.62, delay: 0.08, ease: EASE_OUT_EXPO }}
                />
                <motion.path
                  d="M118 110 L84 84"
                  stroke="#0D9488"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: [0, 0.85, 0] }}
                  transition={{ duration: 0.65, delay: 0.1, ease: EASE_OUT_EXPO }}
                />
              </svg>

              {/* Four tiny scattered requirement dots converging */}
              {[
                { x: -46, y: -38, color: 'bg-primary-bright' },
                { x: 46, y: -34, color: 'bg-sky-accent' },
                { x: -42, y: 38, color: 'bg-mint-accent' },
                { x: 42, y: 36, color: 'bg-primary' },
              ].map((dot, idx) => (
                <motion.span
                  key={idx}
                  initial={{ x: dot.x, y: dot.y, opacity: 0.9, scale: 1 }}
                  animate={{ x: 0, y: 0, opacity: 0, scale: 0.25 }}
                  transition={{ duration: 0.56, delay: idx * 0.03, ease: EASE_OUT_EXPO }}
                  className={`absolute w-2.5 h-2.5 rounded-full ${dot.color}`}
                />
              ))}

              {/* Formed BriefReady double-layer mark */}
              <motion.div
                initial={{ scale: 0.72, opacity: 0, rotate: -6 }}
                animate={{ scale: 1, opacity: 1, rotate: 0 }}
                transition={{ duration: 0.55, delay: 0.2, ease: EASE_OUT_EXPO }}
                className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-navy via-primary-dark to-primary-bright flex items-center justify-center shadow-[var(--shadow-glow-teal)]"
              >
                <svg width="34" height="34" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <motion.rect
                    x="3.5"
                    y="3.5"
                    width="11"
                    height="14.5"
                    rx="2.5"
                    stroke="#FFFFFF"
                    strokeWidth="1.9"
                    initial={{ x: -3, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ duration: 0.45, delay: 0.28, ease: EASE_OUT_EXPO }}
                  />
                  <path d="M7.5 8.5H11M7.5 12.2H10" stroke="#5EEAD4" strokeWidth="1.9" strokeLinecap="round" />
                  <motion.rect
                    x="9.5"
                    y="6.5"
                    width="11"
                    height="14"
                    rx="2.5"
                    fill="#0D9488"
                    stroke="#ECFDF5"
                    strokeWidth="1.75"
                    initial={{ x: 3, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ duration: 0.45, delay: 0.34, ease: EASE_OUT_EXPO }}
                  />
                  <motion.path
                    d="M12.8 13.5L14.5 15.2L17.6 11.8"
                    stroke="#FFFFFF"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.4, delay: 0.56, ease: EASE_OUT_EXPO }}
                  />
                </svg>
              </motion.div>
            </div>

            {/* Wordmark */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.46, ease: EASE_OUT_EXPO }}
              className="text-center"
            >
              <div className="font-display font-extrabold text-2xl tracking-tight text-navy">
                BriefReady <span className="text-primary">– IntentTwin</span>
              </div>
              <div className="mt-1 text-xs font-medium text-on-surface-muted tracking-wide">
                From chaos to clarity
              </div>
            </motion.div>

            <span className="mt-2 text-[11px] text-on-surface-muted/75">Click anywhere to skip</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
