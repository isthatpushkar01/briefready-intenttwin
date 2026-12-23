import { useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from 'framer-motion';
import {
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  ScanLine,
  FileText,
  ChevronRight,
} from 'lucide-react';
import { EASE_OUT_EXPO, SPRING_GENTLE } from './MotionPrimitives';

type Stage = 'chaos' | 'scanning' | 'structured' | 'brief';

const FRAGMENTS = [
  { id: 'f1', text: '“Make it modern”', x: -16, y: -14, rotate: -5, tone: 'bg-unclear-bg text-on-unclear-bg border-unclear/35' },
  { id: 'f2', text: '“Need it ASAP”', x: 20, y: -18, rotate: 4, tone: 'bg-unclear-bg text-on-unclear-bg border-unclear/35' },
  { id: 'f3', text: '“Add online booking”', x: -10, y: 12, rotate: -2.5, tone: 'bg-confirmed-bg text-on-confirmed-bg border-confirmed/35' },
  { id: 'f4', text: '“Keep it simple”', x: 16, y: 10, rotate: 3.5, tone: 'bg-sky-soft text-on-information-bg border-sky-accent/45' },
  { id: 'f5', text: '“Mobile friendly”', x: -2, y: 26, rotate: -1.5, tone: 'bg-mint-soft text-on-mint-accent border-primary/30' },
];

const STRUCTURED_CARDS = [
  {
    id: 'confirmed',
    status: 'Confirmed',
    title: 'Online appointment booking',
    detail: 'Evidence: “Add online booking”',
    explanation: 'Directly stated in the original message with clear functional intent.',
    tone: 'bg-confirmed-bg/65 border-confirmed/35 text-on-confirmed-bg',
    Icon: CheckCircle2,
    iconColor: 'text-confirmed',
  },
  {
    id: 'unclear',
    status: 'Unclear',
    title: 'What does ASAP mean?',
    detail: 'Evidence: “Need it ASAP” — no calendar date',
    explanation: 'Relative urgency creates delivery risk; confirm an exact launch target.',
    tone: 'bg-unclear-bg/65 border-unclear/35 text-on-unclear-bg',
    Icon: AlertTriangle,
    iconColor: 'text-unclear',
  },
  {
    id: 'missing',
    status: 'Missing',
    title: 'Who will provide website content?',
    detail: 'No quotation found — requires confirmation',
    explanation: 'Missing decisions stay flagged until answered instead of being guessed.',
    tone: 'bg-missing-bg/65 border-missing/35 text-on-missing-bg',
    Icon: HelpCircle,
    iconColor: 'text-missing',
  },
];

export function ChaosToClarityHero() {
  const [stage, setStage] = useState<Stage>('chaos');
  const [runId, setRunId] = useState(0);
  const [userPinned, setUserPinned] = useState(false);
  const [activeCardId, setActiveCardId] = useState<string | null>('confirmed');
  const [finePointer, setFinePointer] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);

  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], [4.5, -4.5]), SPRING_GENTLE);
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], [-5.5, 5.5]), SPRING_GENTLE);

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const userReduced = document.documentElement.getAttribute('data-reduced-motion') === 'true';
    setFinePointer(fine && !reduced && !userReduced);
  }, []);

  useEffect(() => {
    if (userPinned) return;
    const t1 = window.setTimeout(() => setStage('scanning'), 1200);
    const t2 = window.setTimeout(() => setStage('structured'), 2700);
    const t3 = window.setTimeout(() => setStage('brief'), 4600);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [runId, userPinned]);

  const replay = () => {
    setUserPinned(false);
    setStage('chaos');
    setActiveCardId('confirmed');
    setRunId((n) => n + 1);
  };

  const selectStage = (s: Stage) => {
    setUserPinned(true);
    setStage(s);
  };

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!finePointer || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    mx.set((e.clientX - rect.left) / rect.width - 0.5);
    my.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleMouseLeave = () => {
    mx.set(0);
    my.set(0);
  };

  return (
    <div className="relative" style={{ perspective: 1100 }}>
      {/* Soft luminous layered halo */}
      <div
        aria-hidden="true"
        className="absolute -inset-3 rounded-[30px] bg-gradient-to-br from-mint-accent/20 via-sky-accent/14 to-transparent blur-2xl opacity-75 dark:opacity-90 -z-10"
      />

      <motion.div
        ref={stageRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={finePointer ? { rotateX, rotateY, transformStyle: 'preserve-3d' } : undefined}
        className="relative bg-surface-card/95 backdrop-blur-xl border border-outline rounded-3xl shadow-[var(--shadow-elevated)] overflow-hidden"
      >
        {/* Top chrome */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-outline bg-surface/65 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-2 w-2 rounded-full bg-primary shrink-0" aria-hidden="true" />
            <span className="text-xs font-display font-bold text-navy truncate">
              From Chaos to Clarity
            </span>
            <span className="hidden sm:inline text-[11px] text-on-surface-muted truncate">
              · Illustrative preview
            </span>
          </div>

          <button
            type="button"
            onClick={replay}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-card border border-outline hover:border-primary/50 text-[11px] font-semibold text-navy transition-all active:scale-[0.96] cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3 h-3 text-primary" />
            Replay
          </button>
        </div>

        {/* Interactive Stage Selector */}
        <div className="px-3.5 sm:px-5 pt-3.5 grid grid-cols-4 gap-1.5">
          {([
            { id: 'chaos', label: 'Raw Notes', short: 'Raw' },
            { id: 'scanning', label: 'Analyzing', short: 'Scan' },
            { id: 'structured', label: 'Classified', short: 'Sort' },
            { id: 'brief', label: 'Brief Ready', short: 'Brief' },
          ] as const).map((s) => {
            const active = stage === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => selectStage(s.id)}
                className={`min-w-0 py-1.5 px-1.5 rounded-xl text-[11px] font-semibold transition-all duration-200 active:scale-[0.97] cursor-pointer whitespace-nowrap text-center ${
                  active
                    ? 'bg-navy text-white shadow-xs'
                    : 'bg-surface-subtle/75 text-on-surface-muted hover:text-navy hover:bg-surface-subtle'
                }`}
              >
                <span className="hidden sm:inline">{s.label}</span>
                <span className="sm:hidden">{s.short}</span>
              </button>
            );
          })}
        </div>

        {/* Stage Canvas */}
        <div className="relative p-5 min-h-[320px] sm:min-h-[344px] flex flex-col justify-center">
          <AnimatePresence mode="wait" initial={false}>
            {stage === 'chaos' && (
              <motion.div
                key={`chaos-${runId}`}
                initial={{ opacity: 0.2 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                className="relative py-5 flex flex-col items-center justify-center"
              >
                {/* Faint converging connector lines */}
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 w-full h-full opacity-45"
                  viewBox="0 0 380 240"
                  fill="none"
                >
                  <path d="M72 48 Q 160 110 190 120" stroke="#14B8A6" strokeWidth="1.2" className="br-flow-dash" />
                  <path d="M308 56 Q 225 110 190 120" stroke="#38BDF8" strokeWidth="1.2" className="br-flow-dash" />
                  <path d="M84 185 Q 150 140 190 120" stroke="#14B8A6" strokeWidth="1.2" className="br-flow-dash" />
                  <path d="M300 182 Q 230 140 190 120" stroke="#0D9488" strokeWidth="1.2" className="br-flow-dash" />
                </svg>

                <div className="relative z-10 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
                  {FRAGMENTS.map((f, idx) => (
                    <motion.button
                      key={f.id}
                      type="button"
                      onClick={() => selectStage('scanning')}
                      initial={{ opacity: 0, y: 18, rotate: f.rotate * 1.4 }}
                      animate={{
                        opacity: 1,
                        y: [0, -5, 0],
                        rotate: f.rotate,
                      }}
                      whileHover={{ scale: 1.06, rotate: 0 }}
                      transition={{
                        opacity: { duration: 0.34, delay: idx * 0.07 },
                        y: { duration: 3.1 + idx * 0.25, repeat: Infinity, ease: 'easeInOut', delay: idx * 0.15 },
                        rotate: { duration: 0.38, delay: idx * 0.07 },
                      }}
                      className={`px-3.5 sm:px-4 py-2 rounded-2xl border shadow-sm text-xs sm:text-sm font-semibold cursor-pointer ${f.tone}`}
                    >
                      {f.text}
                    </motion.button>
                  ))}
                </div>

                <p className="relative z-10 w-full text-center text-xs text-on-surface-muted mt-6">
                  Scattered messages, vague goals &amp; unspoken assumptions — tap any note to scan
                </p>
              </motion.div>
            )}

            {stage === 'scanning' && (
              <motion.div
                key={`scanning-${runId}`}
                initial={{ opacity: 0.2, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.1 } }}
                transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
                className="relative rounded-2xl border border-primary/35 bg-surface p-5 overflow-hidden shadow-inner"
              >
                <div className="br-scan-line absolute inset-x-0 top-0 h-[3px] pointer-events-none" />

                <div className="flex items-center gap-2 text-xs font-semibold text-primary mb-3.5">
                  <ScanLine className="w-4 h-4 shrink-0" />
                  Scanning wording &amp; isolating evidence...
                </div>

                <div className="flex flex-col gap-2.5 text-xs sm:text-sm text-navy/90 leading-relaxed">
                  <p>
                    “We need a{' '}
                    <motion.span
                      initial={{ backgroundColor: 'rgba(217,119,6,0)' }}
                      animate={{ backgroundColor: 'var(--color-unclear-bg)' }}
                      transition={{ duration: 0.4, delay: 0.25 }}
                      className="px-1.5 py-0.5 rounded text-on-unclear-bg font-medium"
                    >
                      modern
                    </motion.span>{' '}
                    salon site with{' '}
                    <motion.span
                      initial={{ backgroundColor: 'rgba(22,163,74,0)' }}
                      animate={{ backgroundColor: 'var(--color-confirmed-bg)' }}
                      transition={{ duration: 0.4, delay: 0.45 }}
                      className="px-1.5 py-0.5 rounded text-on-confirmed-bg font-medium"
                    >
                      online booking
                    </motion.span>
                    .”
                  </p>
                  <p>
                    “Keep it{' '}
                    <motion.span
                      initial={{ backgroundColor: 'rgba(217,119,6,0)' }}
                      animate={{ backgroundColor: 'var(--color-unclear-bg)' }}
                      transition={{ duration: 0.4, delay: 0.65 }}
                      className="px-1.5 py-0.5 rounded text-on-unclear-bg font-medium"
                    >
                      simple
                    </motion.span>
                    , mobile friendly, and launch{' '}
                    <motion.span
                      initial={{ backgroundColor: 'rgba(217,119,6,0)' }}
                      animate={{ backgroundColor: 'var(--color-unclear-bg)' }}
                      transition={{ duration: 0.4, delay: 0.85 }}
                      className="px-1.5 py-0.5 rounded text-on-unclear-bg font-medium"
                    >
                      ASAP
                    </motion.span>
                    .”
                  </p>
                </div>

                <div className="mt-5 pt-3 border-t border-outline flex items-center justify-between gap-2 text-[11px] text-on-surface-muted">
                  <span className="inline-flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" aria-hidden="true" />
                    Mapping verbatim quotes to requirement cards
                  </span>
                </div>
              </motion.div>
            )}

            {stage === 'structured' && (
              <motion.div
                key={`structured-${runId}`}
                initial={{ opacity: 0.2 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.1 } }}
                transition={{ duration: 0.2 }}
                className="flex flex-col gap-2.5"
              >
                {STRUCTURED_CARDS.map((card, i) => {
                  const expanded = activeCardId === card.id;
                  return (
                    <motion.button
                      key={card.id}
                      type="button"
                      onClick={() => {
                        setUserPinned(true);
                        setActiveCardId(expanded ? null : card.id);
                      }}
                      initial={{ opacity: 0, x: -16 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.34, delay: i * 0.08, ease: EASE_OUT_EXPO }}
                      className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${card.tone} ${
                        expanded ? 'shadow-sm ring-1 ring-primary/20' : 'opacity-90 hover:opacity-100'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-bold flex items-center gap-1.5">
                            <card.Icon className={`w-3.5 h-3.5 ${card.iconColor}`} />
                            {card.status}
                          </div>
                          <div className="text-sm font-display font-bold text-navy mt-0.5">{card.title}</div>
                          <div className="text-[11px] opacity-90 mt-0.5">{card.detail}</div>
                        </div>
                        <ChevronRight
                          className={`w-4 h-4 shrink-0 mt-1 transition-transform ${
                            expanded ? 'rotate-90 text-navy' : 'opacity-50'
                          }`}
                        />
                      </div>
                      <AnimatePresence initial={false}>
                        {expanded && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.2 }}
                            className="overflow-hidden"
                          >
                            <div className="mt-2 pt-2 border-t border-current/15 text-[11px] font-medium text-navy/90">
                              {card.explanation}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.button>
                  );
                })}
                <p className="text-center text-[11px] text-on-surface-muted pt-0.5">
                  Tap any card to inspect its evidence reasoning
                </p>
              </motion.div>
            )}

            {stage === 'brief' && (
              <motion.div
                key={`brief-${runId}`}
                initial={{ opacity: 0, y: 12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
                className="rounded-2xl border border-outline bg-surface-card shadow-sm p-5"
              >
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-outline gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-mint-soft text-primary flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-display font-bold text-navy truncate">
                        Structured Project Brief
                      </div>
                      <div className="text-[10px] text-on-surface-muted truncate">
                        Evidence-backed · Ready to share
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-semibold text-on-confirmed-bg bg-confirmed-bg px-2 py-0.5 rounded-full shrink-0">
                    Sample Output
                  </span>
                </div>

                <div className="space-y-2 text-xs">
                  {[
                    { label: '1. Online appointment booking', status: 'Confirmed', tone: 'bg-surface', statusTone: 'text-confirmed' },
                    { label: '2. Mobile-responsive layout', status: 'Confirmed', tone: 'bg-surface', statusTone: 'text-confirmed' },
                    { label: '3. Target launch date (“ASAP”)', status: 'To confirm', tone: 'bg-unclear-bg/45', statusTone: 'text-unclear' },
                    { label: '4. Content ownership', status: 'Missing', tone: 'bg-missing-bg/45', statusTone: 'text-missing' },
                  ].map((row, idx) => (
                    <motion.div
                      key={row.label}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.28, delay: idx * 0.08, ease: EASE_OUT_EXPO }}
                      className={`flex items-center justify-between gap-2 p-2.5 rounded-xl ${row.tone}`}
                    >
                      <span className="font-semibold text-navy truncate">{row.label}</span>
                      <span className={`font-semibold shrink-0 ${row.statusTone}`}>{row.status}</span>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
