import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  GitCompareArrows,
  Copy,
  Check,
  Menu,
  X,
  FileText,
  Sparkles,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { DayNightSwitch } from '../components/DayNightSwitch';
import { ChaosToClarityHero } from '../components/ChaosToClarityHero';
import { BeforeAfterSlider } from '../components/BeforeAfterSlider';
import { AmbientBackdrop, StaggerGrid, StaggerItem, ActionButton, EASE_OUT_EXPO } from '../components/MotionPrimitives';
import { useApp } from '../context/AppContext';

export function LandingScreen() {
  const { navigate, requireAuthNavigate, isAuthenticated, showToast } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Interactive Bento states (clearly labeled illustrative previews)
  const [highlightedQuote, setHighlightedQuote] = useState(true);
  const [selectedVagueWord, setSelectedVagueWord] = useState<'modern' | 'quickly' | 'simple'>('quickly');
  const [missingChecked, setMissingChecked] = useState<string[]>(['pages']);
  const [demoTwinConflict, setDemoTwinConflict] = useState(true);
  const [demoBriefChecks, setDemoBriefChecks] = useState([true, false, true]);
  const [demoCopied, setDemoCopied] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleCopyDemo = async () => {
    await navigator.clipboard?.writeText('BriefReady – Example Scope Preview\n- Online Booking (Confirmed)\n- Target Launch Date (To be confirmed)').catch(() => {});
    setDemoCopied(true);
    showToast('Illustrative snippet copied.');
    window.setTimeout(() => setDemoCopied(false), 1800);
  };

  const VAGUE_EXPLANATIONS = {
    modern: 'Subjective aesthetic — ask for 1–2 reference websites to align expectations.',
    quickly: 'Undefined timeline — clarify exact launch date and review milestones.',
    simple: 'Unclear scope boundary — confirm exact pages, flows, and excluded features.',
  };

  return (
    <div className="min-h-screen text-on-surface flex flex-col relative">
      <AmbientBackdrop />

      {/* Floating Rounded Glass Navbar */}
      <div className="sticky top-0 z-40 px-3 sm:px-6 pt-3">
        <header
          className={`max-w-[1200px] mx-auto rounded-2xl border br-glass transition-all duration-200 ${
            scrolled
              ? 'h-14 border-outline shadow-[var(--shadow-soft)] px-4 sm:px-5'
              : 'h-16 border-white/80 shadow-xs px-4 sm:px-6'
          } flex items-center justify-between gap-6`}
        >
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="cursor-pointer rounded-lg"
          >
            <BrandLogo />
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-on-surface-muted">
            <a href="#how-it-works" className="hover:text-navy transition-colors whitespace-nowrap">
              How It Works
            </a>
            <a href="#features" className="hover:text-navy transition-colors whitespace-nowrap">
              Features
            </a>
            <a href="#intenttwin" className="hover:text-navy transition-colors whitespace-nowrap">
              IntentTwin
            </a>
            <button
              type="button"
              onClick={() => navigate('help')}
              className="hover:text-navy transition-colors whitespace-nowrap cursor-pointer"
            >
              Help
            </button>
          </nav>

          <div className="hidden md:flex items-center gap-3 shrink-0">
            <DayNightSwitch size={10} />
            {isAuthenticated ? (
              <ActionButton
                onClick={() => navigate('dashboard')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy text-white text-sm font-semibold hover:bg-primary transition-colors whitespace-nowrap"
              >
                Open Dashboard
                <ArrowRight className="w-3.5 h-3.5" />
              </ActionButton>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate('login')}
                  className="px-3 py-1.5 text-sm font-medium text-on-surface-muted hover:text-navy transition-colors cursor-pointer whitespace-nowrap"
                >
                  Sign In
                </button>
                <ActionButton
                  onClick={() => navigate('signup')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy text-white text-sm font-semibold hover:bg-primary transition-colors whitespace-nowrap"
                >
                  Get Started
                  <ArrowRight className="w-3.5 h-3.5" />
                </ActionButton>
              </>
            )}
          </div>

          <div className="md:hidden flex items-center gap-1.5 shrink-0">
            <DayNightSwitch size={9} />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              className="p-2 rounded-xl text-on-surface-muted hover:bg-surface-subtle cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </header>

        {mobileMenuOpen && (
          <div className="md:hidden mt-2 max-w-[1200px] mx-auto rounded-2xl bg-white border border-outline shadow-xl p-4 flex flex-col gap-2">
            <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 text-sm font-medium rounded-xl hover:bg-surface-subtle">
              How It Works
            </a>
            <a href="#features" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 text-sm font-medium rounded-xl hover:bg-surface-subtle">
              Features
            </a>
            <a href="#intenttwin" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 text-sm font-medium rounded-xl hover:bg-surface-subtle">
              IntentTwin
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                navigate('help');
              }}
              className="px-3 py-2 text-sm font-medium rounded-xl hover:bg-surface-subtle text-left cursor-pointer"
            >
              Help &amp; Docs
            </button>
            <div className="pt-2 border-t border-outline flex items-center gap-2">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate('dashboard');
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-navy text-white text-sm font-semibold cursor-pointer"
                >
                  Open Dashboard
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate('login');
                    }}
                    className="flex-1 py-2.5 rounded-xl border border-outline text-sm font-semibold cursor-pointer"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate('signup');
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-navy text-white text-sm font-semibold cursor-pointer"
                  >
                    Get Started
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      <main className="flex-1">
        {/* HERO SECTION */}
        <section className="max-w-[1240px] mx-auto px-4 sm:px-6 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
              className="lg:col-span-6"
            >
              <div className="text-xs font-display font-bold text-primary mb-4">
                BriefReady – IntentTwin · Team Fusion
              </div>

              <h1 className="font-display font-extrabold text-[clamp(2.35rem,4.8vw,3.9rem)] leading-[1.06] tracking-[-0.03em] text-navy [text-wrap:balance]">
                Turn messy requests into{' '}
                <span className="relative inline-block">
                  <span className="br-gradient-text">crystal-clear</span>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 260 16"
                    className="absolute -bottom-1 left-0 w-full h-3 overflow-visible"
                  >
                    <motion.path
                      d="M3 12 Q 70 2, 132 10 T 257 8"
                      fill="none"
                      stroke="#14B8A6"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      initial={{ pathLength: 0, opacity: 0 }}
                      animate={{ pathLength: 1, opacity: 1 }}
                      transition={{ duration: 0.85, delay: 0.35, ease: EASE_OUT_EXPO }}
                    />
                  </svg>
                </span>{' '}
                briefs.
              </h1>

              <p className="mt-6 text-[17px] leading-relaxed text-on-surface-muted max-w-xl">
                Understand what your client means, uncover what’s missing and align expectations before development
                begins.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <ActionButton
                  onClick={() => requireAuthNavigate('analyzer')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-navy via-primary-dark to-primary text-white text-sm font-semibold shadow-[var(--shadow-glow-teal)] hover:brightness-105 transition-all"
                >
                  <Sparkles className="w-4 h-4" />
                  Analyze Request
                  <ArrowRight className="w-4 h-4" />
                </ActionButton>
                <ActionButton
                  onClick={() => (isAuthenticated ? navigate('dashboard') : navigate('signup'))}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-white border border-outline text-navy text-sm font-semibold hover:border-primary/40 hover:bg-mint-tint/50 transition-all shadow-xs"
                >
                  {isAuthenticated ? 'Open Dashboard' : 'Get Started'}
                </ActionButton>
              </div>
              <p className="mt-4 text-xs text-on-surface-muted">
                Sign in with your account to save evidence-backed briefs and run blind IntentTwin stakeholder reviews.
              </p>
            </motion.div>

            {/* Right: Signature Chaos to Clarity Visual */}
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.65, delay: 0.15, ease: EASE_OUT_EXPO }}
              className="lg:col-span-6"
            >
              <ChaosToClarityHero />
            </motion.div>
          </div>
        </section>

        {/* INTERACTIVE BEFORE & AFTER COMPARISON */}
        <section id="how-it-works" className="max-w-[1240px] mx-auto px-4 sm:px-6 py-14 lg:py-20">
          <div className="max-w-2xl mb-8">
            <div className="text-xs font-display font-bold text-primary mb-2">Interactive Concept Preview</div>
            <h2 className="font-display font-bold text-[clamp(1.75rem,3vw,2.4rem)] leading-tight tracking-tight text-navy">
              See what your client actually told you.
            </h2>
            <p className="mt-2.5 text-base text-on-surface-muted">
              Drag the slider to compare a vague request against a structured, evidence-backed project brief format.
            </p>
          </div>

          <BeforeAfterSlider />
        </section>

        {/* ASYMMETRICAL BENTO FEATURES GRID */}
        <section id="features" className="max-w-[1240px] mx-auto px-4 sm:px-6 py-14 lg:py-20">
          <div className="max-w-2xl mb-10">
            <div className="text-xs font-display font-bold text-primary mb-2">Capabilities</div>
            <h2 className="font-display font-bold text-[clamp(1.75rem,3vw,2.4rem)] leading-tight tracking-tight text-navy">
              Six focused tools built to eliminate guesswork.
            </h2>
          </div>

          <StaggerGrid className="grid md:grid-cols-12 gap-5">
            {/* 1. Evidence-Based Extraction */}
            <StaggerItem className="md:col-span-7 p-6 sm:p-7 rounded-3xl bg-white border border-outline shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-elevated)] transition-shadow flex flex-col justify-between gap-5">
              <div>
                <h3 className="font-display font-bold text-xl text-navy">Evidence-Based Extraction</h3>
                <p className="mt-1.5 text-sm text-on-surface-muted">
                  Click the source line to see how every confirmed requirement traces directly back to verbatim client wording.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setHighlightedQuote((v) => !v)}
                  className="p-4 rounded-2xl bg-surface border border-outline text-left text-xs leading-relaxed cursor-pointer hover:border-primary/40 transition-colors"
                >
                  “Patients can{' '}
                  <span
                    className={`px-1 rounded transition-colors ${
                      highlightedQuote ? 'bg-confirmed-bg text-on-confirmed-bg font-semibold' : ''
                    }`}
                  >
                    reschedule up to 24 hours before their visit
                  </span>
                  .”
                </button>
                <div
                  className={`p-4 rounded-2xl border transition-all ${
                    highlightedQuote ? 'bg-confirmed-bg/50 border-confirmed/40' : 'bg-surface border-outline'
                  }`}
                >
                  <div className="text-[11px] font-bold text-on-confirmed-bg flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-confirmed" />
                    Confirmed Requirement
                  </div>
                  <div className="text-xs font-semibold text-navy mt-1">
                    Self-service 24-hour rescheduling rule
                  </div>
                </div>
              </div>
            </StaggerItem>

            {/* 2. Ambiguity Detection */}
            <StaggerItem className="md:col-span-5 p-6 sm:p-7 rounded-3xl bg-white border border-outline shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-elevated)] transition-shadow flex flex-col justify-between gap-4">
              <div>
                <h3 className="font-display font-bold text-xl text-navy">Ambiguity Detection</h3>
                <p className="mt-1.5 text-sm text-on-surface-muted">
                  Tap any flagged word to see why it creates risk.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(['modern', 'quickly', 'simple'] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setSelectedVagueWord(w)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      selectedVagueWord === w
                        ? 'bg-unclear-bg border-unclear text-on-unclear-bg shadow-xs'
                        : 'bg-surface border-outline text-on-surface-muted hover:text-navy'
                    }`}
                  >
                    “{w}”
                  </button>
                ))}
              </div>
              <div className="p-3.5 rounded-2xl bg-unclear-bg/40 border border-unclear/20 text-xs text-navy leading-relaxed">
                {VAGUE_EXPLANATIONS[selectedVagueWord]}
              </div>
            </StaggerItem>

            {/* 3. Missing Decision Detection */}
            <StaggerItem className="md:col-span-5 p-6 sm:p-7 rounded-3xl bg-white border border-outline shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-elevated)] transition-shadow flex flex-col justify-between gap-4">
              <div>
                <h3 className="font-display font-bold text-xl text-navy">Missing Decision Detection</h3>
                <p className="mt-1.5 text-sm text-on-surface-muted">
                  Surface unanswered questions before quoting scope.
                </p>
              </div>
              <div className="space-y-2">
                {[
                  { id: 'pages', label: 'How many pages are included?' },
                  { id: 'content', label: 'Who provides photos & copy?' },
                  { id: 'privacy', label: 'Which privacy standard applies?' },
                ].map((item) => {
                  const done = missingChecked.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        setMissingChecked((prev) =>
                          prev.includes(item.id) ? prev.filter((i) => i !== item.id) : [...prev, item.id]
                        )
                      }
                      className="w-full p-2.5 rounded-xl bg-surface border border-outline flex items-center gap-2.5 text-left text-xs cursor-pointer hover:border-primary/40"
                    >
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 text-confirmed shrink-0" />
                      ) : (
                        <HelpCircle className="w-4 h-4 text-missing shrink-0" />
                      )}
                      <span className={done ? 'line-through text-on-surface-muted' : 'font-medium text-navy'}>
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </StaggerItem>

            {/* 4. IntentTwin Spotlight */}
            <StaggerItem className="md:col-span-7 p-6 sm:p-7 rounded-3xl bg-gradient-to-br from-navy via-navy to-primary-dark text-white shadow-[var(--shadow-elevated)] flex flex-col justify-between gap-5">
              <div id="intenttwin" className="scroll-mt-24 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-mint-accent mb-1">
                    <GitCompareArrows className="w-4 h-4" />
                    Signature Feature (Optional)
                  </div>
                  <h3 className="font-display font-bold text-2xl">IntentTwin Dual-Perspective</h3>
                  <p className="mt-1 text-sm text-slate-300 max-w-md">
                    Invite your client and developer to answer blind alignment scenarios independently before revealing results.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDemoTwinConflict((v) => !v)}
                  className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold whitespace-nowrap cursor-pointer self-start"
                >
                  {demoTwinConflict ? 'Preview Aligned' : 'Preview Conflict'}
                </button>
              </div>

              <div className="grid sm:grid-cols-3 gap-3 items-center">
                <div className="p-3.5 rounded-2xl bg-primary/30 border border-mint-accent/40">
                  <div className="text-[11px] font-semibold text-mint-accent">Client (Teal)</div>
                  <div className="text-xs font-bold mt-1">Instant confirmation</div>
                </div>
                <div className="flex flex-col items-center justify-center gap-1 py-1">
                  <div className={`h-0.5 w-full rounded-full transition-colors ${demoTwinConflict ? 'bg-unclear' : 'bg-confirmed'}`} />
                  <span className={`text-[11px] font-bold ${demoTwinConflict ? 'text-amber-300' : 'text-emerald-300'}`}>
                    {demoTwinConflict ? 'Mismatch Detected' : 'Mutually Approved'}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-sky-accent/20 border border-sky-accent/40">
                  <div className="text-[11px] font-semibold text-sky-200">Developer (Blue)</div>
                  <div className="text-xs font-bold mt-1">
                    {demoTwinConflict ? 'Manual approval' : 'Instant confirmation'}
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => requireAuthNavigate('intenttwin')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-mint-accent hover:text-white cursor-pointer"
                >
                  Open IntentTwin Workspace
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </StaggerItem>

            {/* 5. Smart Clarification Questions */}
            <StaggerItem className="md:col-span-6 p-6 sm:p-7 rounded-3xl bg-white border border-outline shadow-[var(--shadow-soft)] flex flex-col justify-between gap-4">
              <div>
                <h3 className="font-display font-bold text-xl text-navy">Smart Clarification Questions</h3>
                <p className="mt-1.5 text-sm text-on-surface-muted">
                  Turn vague phrases and missing decisions into prioritized client-ready questions stored in your workspace.
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-surface border border-outline flex flex-col gap-2 text-xs">
                <div className="flex items-center gap-2 text-on-unclear-bg font-medium">
                  <AlertTriangle className="w-3.5 h-3.5 text-unclear shrink-0" />
                  <span>Gap: “pass basic healthcare privacy checks”</span>
                </div>
                <div className="pl-5 text-navy font-semibold">
                  → “Which specific standard applies: HIPAA, PIPEDA, or standard SSL + consent?”
                </div>
              </div>
            </StaggerItem>

            {/* 6. Editable Project Brief */}
            <StaggerItem className="md:col-span-6 p-6 sm:p-7 rounded-3xl bg-white border border-outline shadow-[var(--shadow-soft)] flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display font-bold text-xl text-navy">Editable Project Brief</h3>
                  <p className="mt-1.5 text-sm text-on-surface-muted">
                    Checklist-driven brief editor with autosave, version history, undo/redo, copy, and PDF export.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyDemo()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-surface-subtle hover:bg-mint-soft text-xs font-semibold text-navy cursor-pointer shrink-0"
                >
                  {demoCopied ? <Check className="w-3.5 h-3.5 text-confirmed" /> : <Copy className="w-3.5 h-3.5" />}
                  {demoCopied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className="space-y-1.5 text-xs">
                {['3-step booking flow', '24-hour reschedule link', 'Email confirmation template'].map((txt, idx) => (
                  <button
                    key={txt}
                    type="button"
                    onClick={() => setDemoBriefChecks((arr) => arr.map((v, i) => (i === idx ? !v : v)))}
                    className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-surface cursor-pointer text-left"
                  >
                    <input type="checkbox" readOnly checked={demoBriefChecks[idx]} className="rounded text-primary" />
                    <span className={demoBriefChecks[idx] ? 'line-through text-on-surface-muted' : 'text-navy font-medium'}>
                      {txt}
                    </span>
                  </button>
                ))}
              </div>
            </StaggerItem>
          </StaggerGrid>
        </section>

        {/* Bottom CTA */}
        <section className="max-w-[1240px] mx-auto px-4 sm:px-6 pb-20">
          <div className="p-8 sm:p-12 rounded-3xl bg-white border border-outline shadow-[var(--shadow-soft)] flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary mb-2">
                <FileText className="w-4 h-4" />
                Clarify before you create.
              </div>
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-navy">
                Ready to turn your next request into a verified brief?
              </h2>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <ActionButton
                onClick={() => requireAuthNavigate('analyzer')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-primary text-white text-sm font-semibold hover:bg-primary-dark transition-colors shadow-sm"
              >
                Analyze Request
                <ArrowRight className="w-4 h-4" />
              </ActionButton>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-outline bg-white/80 py-8">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <BrandLogo showTwin />
            <span className="text-xs text-on-surface-muted">
              Developed by Team Fusion · Clarify before you create.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-on-surface-muted">
            <button type="button" onClick={() => requireAuthNavigate('dashboard')} className="hover:text-navy cursor-pointer">
              Dashboard
            </button>
            <button type="button" onClick={() => requireAuthNavigate('analyzer')} className="hover:text-navy cursor-pointer">
              Request Analyzer
            </button>
            <button type="button" onClick={() => navigate('help')} className="hover:text-navy cursor-pointer">
              Help
            </button>
            {!isAuthenticated && (
              <>
                <button type="button" onClick={() => navigate('login')} className="hover:text-navy cursor-pointer">
                  Sign In
                </button>
                <button type="button" onClick={() => navigate('signup')} className="hover:text-navy cursor-pointer">
                  Get Started
                </button>
              </>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
