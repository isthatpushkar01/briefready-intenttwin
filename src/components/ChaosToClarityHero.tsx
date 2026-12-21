import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RotateCcw, CheckCircle2, AlertTriangle, HelpCircle, ScanLine, FileText } from 'lucide-react';
import { EASE_OUT_EXPO } from './MotionPrimitives';

type Stage = 'chaos' | 'scanning' | 'structured' | 'brief';

const FRAGMENTS = [
  { id: 'f1', text: '“Make it modern”', x: -18, y: -12, rotate: -6, tone: 'bg-unclear-bg text-on-unclear-bg border-unclear/30' },
  { id: 'f2', text: '“Need it ASAP”', x: 24, y: -22, rotate: 5, tone: 'bg-unclear-bg text-on-unclear-bg border-unclear/30' },
  { id: 'f3', text: '“Add online booking”', x: -10, y: 18, rotate: -3, tone: 'bg-confirmed-bg text-on-confirmed-bg border-confirmed/30' },
  { id: 'f4', text: '“Keep it simple”', x: 18, y: 10, rotate: 4, tone: 'bg-sky-soft text-on-information-bg border-sky-accent/40' },
  { id: 'f5', text: '“Mobile friendly”', x: -2, y: 36, rotate: -2, tone: 'bg-mint-soft text-on-mint-accent border-primary/25' },
];

export function ChaosToClarityHero() {
  const [stage, setStage] = useState<Stage>('chaos');
  const [runId, setRunId] = useState(0);

  useEffect(() => {
    const t1 = window.setTimeout(() => setStage('scanning'), 1100);
    const t2 = window.setTimeout(() => setStage('structured'), 2600);
    const t3 = window.setTimeout(() => setStage('brief'), 4300);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [runId]);

  const replay = () => {
    setStage('chaos');
    setRunId((n) => n + 1);
  };

  return (
    <div className="relative">
      {/* Subtle outer halo */}
      <div
        aria-hidden="true"
        className="absolute -inset-4 rounded-3xl bg-gradient-to-br from-mint-accent/25 via-sky-accent/15 to-transparent blur-2xl -z-10"
      />

      <div className="relative bg-white/92 backdrop-blur-xl border border-outline rounded-3xl shadow-[var(--shadow-elevated)] overflow-hidden">
        {/* Top bar */}
        <div className="px-5 py-3.5 border-b border-outline bg-surface/60 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-primary" />
            <span className="text-xs font-display font-bold text-navy truncate">
              Chaos to Clarity
            </span>
            <span className="hidden sm:inline text-[11px] text-on-surface-muted">
              · Illustrative preview
            </span>
          </div>

          <button
            type="button"
            onClick={replay}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-outline hover:border-primary/40 text-[11px] font-semibold text-navy transition-colors cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3 h-3 text-primary" />
            Replay
          </button>
        </div>

        {/* Interactive Stage Progress */}
        <div className="px-5 pt-3.5 flex items-center gap-1.5">
          {([
            { id: 'chaos', label: 'Raw Notes' },
            { id: 'scanning', label: 'Analyzing' },
            { id: 'structured', label: 'Classified' },
            { id: 'brief', label: 'Brief Ready' },
          ] as const).map((s) => {
            const active = stage === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStage(s.id)}
                className={`flex-1 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-navy text-white shadow-xs'
                    : 'bg-surface-subtle text-on-surface-muted hover:text-navy'
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>

        {/* Stage Canvas */}
        <div className="relative p-5 min-h-[300px] sm:min-h-[320px] flex flex-col justify-center">
          <AnimatePresence mode="wait">
            {stage === 'chaos' && (
              <motion.div
                key={`chaos-${runId}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
                className="flex flex-wrap items-center justify-center gap-3 py-6"
              >
                {FRAGMENTS.map((f, idx) => (
                  <motion.div
                    key={f.id}
                    initial={{ opacity: 0, y: 18, rotate: f.rotate * 1.4 }}
                    animate={{
                      opacity: 1,
                      y: [0, -5, 0],
                      rotate: f.rotate,
                    }}
                    transition={{
                      opacity: { duration: 0.35, delay: idx * 0.08 },
                      y: { duration: 3.2, repeat: Infinity, ease: 'easeInOut', delay: idx * 0.2 },
                      rotate: { duration: 0.4, delay: idx * 0.08 },
                    }}
                    className={`px-4 py-2.5 rounded-2xl border shadow-sm text-xs sm:text-sm font-semibold ${f.tone}`}
                  >
                    {f.text}
                  </motion.div>
                ))}
                <p className="w-full text-center text-xs text-on-surface-muted mt-4">
                  Unstructured emails, chat threads &amp; vague expectations
                </p>
              </motion.div>
            )}

            {stage === 'scanning' && (
              <motion.div
                key={`scanning-${runId}`}
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
                className="relative rounded-2xl border border-primary/30 bg-surface p-5 overflow-hidden"
              >
                {/* Animated teal scanning laser line */}
                <div className="br-scan-line absolute inset-x-0 top-0 h-0.5 pointer-events-none" />

                <div className="flex items-center gap-2 text-xs font-semibold text-primary mb-3">
                  <ScanLine className="w-4 h-4" />
                  Scanning source wording &amp; flagging missing decisions...
                </div>

                <div className="flex flex-col gap-2.5 text-xs sm:text-sm text-navy/85 leading-relaxed">
                  <p>
                    “We need a <span className="px-1.5 py-0.5 rounded bg-unclear-bg text-on-unclear-bg font-medium">modern</span> salon site with{' '}
                    <span className="px-1.5 py-0.5 rounded bg-confirmed-bg text-on-confirmed-bg font-medium">online booking</span>.”
                  </p>
                  <p>
                    “Keep it <span className="px-1.5 py-0.5 rounded bg-unclear-bg text-on-unclear-bg font-medium">simple</span>, mobile friendly, and launch{' '}
                    <span className="px-1.5 py-0.5 rounded bg-unclear-bg text-on-unclear-bg font-medium">ASAP</span>.”
                  </p>
                </div>

                <div className="mt-5 pt-3 border-t border-outline flex items-center gap-2 text-[11px] text-on-surface-muted">
                  <span className="h-2 w-2 rounded-full bg-primary-bright animate-ping" />
                  Checking verbatim quotes against original request
                </div>
              </motion.div>
            )}

            {stage === 'structured' && (
              <motion.div
                key={`structured-${runId}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="flex flex-col gap-3"
              >
                {[
                  {
                    status: 'Confirmed',
                    title: 'Online appointment booking',
                    detail: 'Evidence: “Add online booking”',
                    tone: 'bg-confirmed-bg/70 border-confirmed/30 text-on-confirmed-bg',
                    Icon: CheckCircle2,
                    iconColor: 'text-confirmed',
                  },
                  {
                    status: 'Unclear',
                    title: 'What does ASAP mean?',
                    detail: 'Evidence: “Need it ASAP” — no calendar date',
                    tone: 'bg-unclear-bg/70 border-unclear/30 text-on-unclear-bg',
                    Icon: AlertTriangle,
                    iconColor: 'text-unclear',
                  },
                  {
                    status: 'Missing',
                    title: 'Who will provide website content?',
                    detail: 'No quotation found — requires confirmation',
                    tone: 'bg-missing-bg/70 border-missing/30 text-on-missing-bg',
                    Icon: HelpCircle,
                    iconColor: 'text-missing',
                  },
                ].map((card, i) => (
                  <motion.div
                    key={card.title}
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.32, delay: i * 0.1, ease: EASE_OUT_EXPO }}
                    className={`p-3.5 rounded-2xl border flex items-start justify-between gap-3 ${card.tone}`}
                  >
                    <div>
                      <div className="text-[11px] font-bold flex items-center gap-1.5">
                        <card.Icon className={`w-3.5 h-3.5 ${card.iconColor}`} />
                        {card.status}
                      </div>
                      <div className="text-sm font-display font-bold text-navy mt-0.5">{card.title}</div>
                      <div className="text-[11px] opacity-85 mt-0.5">{card.detail}</div>
                    </div>
                  </motion.div>
                ))}
              </motion.div>
            )}

            {stage === 'brief' && (
              <motion.div
                key={`brief-${runId}`}
                initial={{ opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.38, ease: EASE_OUT_EXPO }}
                className="rounded-2xl border border-outline bg-white shadow-sm p-5"
              >
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-outline">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-mint-soft text-primary flex items-center justify-center">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-display font-bold text-navy">Structured Project Brief</div>
                      <div className="text-[10px] text-on-surface-muted">Evidence-backed · Ready to share</div>
                    </div>
                  </div>
                  <span className="text-[10px] font-semibold text-on-confirmed-bg bg-confirmed-bg px-2 py-0.5 rounded-full">
                    Verified Scope
                  </span>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface">
                    <span className="font-semibold text-navy">1. Online appointment booking</span>
                    <span className="text-confirmed font-semibold">Confirmed</span>
                  </div>
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface">
                    <span className="font-semibold text-navy">2. Mobile-responsive layout</span>
                    <span className="text-confirmed font-semibold">Confirmed</span>
                  </div>
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-unclear-bg/45">
                    <span className="font-semibold text-navy">3. Target launch date (“ASAP”)</span>
                    <span className="text-unclear font-semibold">To be confirmed</span>
                  </div>
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-missing-bg/45">
                    <span className="font-semibold text-navy">4. Content ownership</span>
                    <span className="text-missing font-semibold">To be confirmed</span>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
