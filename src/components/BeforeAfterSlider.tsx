import { useState } from 'react';
import { MoveHorizontal, CheckCircle2, AlertTriangle, HelpCircle } from 'lucide-react';

export function BeforeAfterSlider() {
  const [split, setSplit] = useState(50);

  return (
    <div className="flex flex-col gap-5">
      {/* Desktop / Tablet Interactive Draggable Slider */}
      <div className="hidden md:block relative rounded-3xl border border-outline bg-surface-card shadow-[var(--shadow-soft)] overflow-hidden select-none">
        {/* Base Layer: Structured Brief (Right) */}
        <div className="p-8 lg:p-10 bg-gradient-to-br from-surface-card via-mint-tint/55 to-sky-soft/35 min-h-[340px] flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-semibold text-on-surface-muted opacity-0 pointer-events-none">spacer</span>
            <span className="text-xs font-display font-bold text-primary">
              Structured Project Brief · BriefReady Output
            </span>
          </div>

          <div className="ml-auto w-[48%] flex flex-col gap-3">
            <div className="p-3.5 rounded-xl bg-surface-card border border-confirmed/30 shadow-xs">
              <div className="text-xs font-bold text-on-confirmed-bg flex items-center gap-1.5 mb-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-confirmed" />
                Confirmed
              </div>
              <ul className="text-xs text-navy space-y-0.5">
                <li>• Salon website</li>
                <li>• Online booking</li>
              </ul>
            </div>

            <div className="p-3.5 rounded-xl bg-surface-card border border-unclear/30 shadow-xs">
              <div className="text-xs font-bold text-on-unclear-bg flex items-center gap-1.5 mb-1">
                <AlertTriangle className="w-3.5 h-3.5 text-unclear" />
                Unclear
              </div>
              <ul className="text-xs text-navy space-y-0.5">
                <li>• “Modern” design preference</li>
                <li>• Delivery timeline (“quickly”)</li>
              </ul>
            </div>

            <div className="p-3.5 rounded-xl bg-surface-card border border-missing/30 shadow-xs">
              <div className="text-xs font-bold text-on-missing-bg flex items-center gap-1.5 mb-1">
                <HelpCircle className="w-3.5 h-3.5 text-missing" />
                Missing
              </div>
              <ul className="text-xs text-navy space-y-0.5">
                <li>• Number of pages</li>
                <li>• Content ownership</li>
                <li>• Booking confirmation workflow</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Clipped Left Layer: Original Client Request */}
        <div
          className="absolute inset-0 p-8 lg:p-10 bg-navy text-white flex flex-col justify-center"
          style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
        >
          <div className="max-w-md">
            <div className="text-xs font-semibold text-mint-accent mb-3">
              Original Client Request
            </div>
            <p className="font-display font-bold text-2xl lg:text-[30px] leading-snug tracking-tight">
              “Build a{' '}
              <span className="underline decoration-unclear decoration-2 underline-offset-4">modern</span>{' '}
              <span className="underline decoration-mint-accent decoration-2 underline-offset-4">salon website</span>{' '}
              with{' '}
              <span className="underline decoration-confirmed decoration-2 underline-offset-4">online booking</span>.
              I need it{' '}
              <span className="underline decoration-unclear decoration-2 underline-offset-4">quickly</span>.”
            </p>
            <p className="mt-5 text-xs text-slate-300">
              Drag the handle to reveal every hidden assumption and missing decision.
            </p>
          </div>
        </div>

        {/* Vertical Divider & Handle */}
        <div
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-primary shadow-[0_0_16px_rgba(13,148,136,0.5)]"
          style={{ left: `${split}%` }}
        >
          <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-surface-card border-2 border-primary shadow-lg flex items-center justify-center text-primary">
            <MoveHorizontal className="w-4 h-4" />
          </div>
        </div>

        {/* Accessible Range Overlay (Keyboard + Pointer + Touch) */}
        <input
          type="range"
          min={15}
          max={85}
          value={split}
          onChange={(e) => setSplit(Number(e.target.value))}
          aria-label="Drag to compare original client request and structured project brief"
          className="br-slider absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-10"
        />
      </div>

      {/* Mobile Stacked View */}
      <div className="grid md:hidden gap-4">
        <div className="p-6 rounded-2xl bg-navy text-white border border-white/10">
          <div className="text-xs font-semibold text-mint-accent mb-2">Original Client Request</div>
          <p className="font-display font-bold text-xl leading-snug">
            “Build a modern salon website with online booking. I need it quickly.”
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-surface-card border border-outline flex flex-col gap-3">
          <div className="text-xs font-display font-bold text-primary">Structured Project Brief</div>
          <div className="text-xs space-y-2">
            <div className="p-3 rounded-xl bg-confirmed-bg/50 border border-confirmed/20 text-on-confirmed-bg">
              <strong>Confirmed:</strong> Salon website, Online booking
            </div>
            <div className="p-3 rounded-xl bg-unclear-bg/50 border border-unclear/20 text-on-unclear-bg">
              <strong>Unclear:</strong> Modern design preference, Delivery timeline
            </div>
            <div className="p-3 rounded-xl bg-missing-bg/50 border border-missing/20 text-on-missing-bg">
              <strong>Missing:</strong> Number of pages, Content ownership, Booking confirmation workflow
            </div>
          </div>
        </div>
      </div>

      <div className="hidden md:flex items-center justify-between text-xs text-on-surface-muted px-1">
        <span>← Original Client Request</span>
        <span>Use mouse drag or ← → arrow keys</span>
        <span>Structured Project Brief →</span>
      </div>
    </div>
  );
}
