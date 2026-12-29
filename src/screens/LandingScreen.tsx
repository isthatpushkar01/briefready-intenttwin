import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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
  MessageSquareText,
  ScanSearch,
  Mic,
  Volume2,
  ClipboardCheck,
  GitBranch,
  Workflow,
  FlaskConical,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { BrandIntro } from '../components/BrandIntro';
import { DayNightSwitch } from '../components/DayNightSwitch';
import { ChaosToClarityHero } from '../components/ChaosToClarityHero';
import { BeforeAfterSlider } from '../components/BeforeAfterSlider';
import {
  AmbientBackdrop,
  AnimatedButton,
  AnimatedWaveform,
  EASE_OUT_EXPO,
  MagneticButton,
  ReadingProgressBar,
  RevealOnScroll,
  SpotlightCard,
  StaggerGrid,
  StaggerItem,
} from '../components/MotionPrimitives';
import { useApp } from '../context/AppContext';
import { copyTextToClipboard } from '../lib/clipboard';

const STORY_STEPS = [
  {
    step: '01',
    title: 'Client message',
    caption: 'Paste messy emails, chats, or voice transcripts.',
    Icon: MessageSquareText,
    accent: 'text-navy bg-surface-subtle border-outline',
  },
  {
    step: '02',
    title: 'Explicit requirements',
    caption: 'Extract concrete facts linked to verbatim quotes.',
    Icon: CheckCircle2,
    accent: 'text-confirmed bg-confirmed-bg/70 border-confirmed/30',
  },
  {
    step: '03',
    title: 'Ambiguous wording',
    caption: 'Flag vague terms like “modern” or “ASAP.”',
    Icon: ScanSearch,
    accent: 'text-unclear bg-unclear-bg/70 border-unclear/30',
  },
  {
    step: '04',
    title: 'Missing decisions',
    caption: 'Surface unstated scope choices instead of guessing.',
    Icon: HelpCircle,
    accent: 'text-missing bg-missing-bg/70 border-missing/30',
  },
  {
    step: '05',
    title: 'IntentTwin review',
    caption: 'Catch client–developer mismatches blindly.',
    Icon: GitCompareArrows,
    accent: 'text-primary bg-mint-soft border-primary/30',
  },
  {
    step: '06',
    title: 'Structured brief',
    caption: 'Deliver a clear, editable, shareable scope.',
    Icon: ClipboardCheck,
    accent: 'text-on-information-bg bg-sky-soft border-sky-accent/40',
  },
];

const HERO_WORDS = ['Turn', 'unclear', 'requests', 'into'];

export function LandingScreen() {
  const { navigate, requireAuthNavigate, enterDemoWorkspace, demoBusy, demoError, isAuthenticated, showToast } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [demoLoading, setDemoLoading] = useState<'analyzer' | 'dashboard' | null>(null);

  // Section links must not change the hash used by the workspace router.
  const jumpToPreview = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const target = document.getElementById(event.currentTarget.hash.slice(1));
    if (!target) return;
    event.preventDefault();
    setMobileMenuOpen(false);
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  };

  const handleEnterDemo = async (target: 'analyzer' | 'dashboard') => {
    if (demoLoading) return;
    setDemoLoading(target);
    try {
      await enterDemoWorkspace(target);
    } finally {
      setDemoLoading(null);
    }
  };

  // Interactive Bento states (clearly labeled illustrative previews — zero stored user data)
  const [highlightedQuote, setHighlightedQuote] = useState(true);
  const [selectedVagueWord, setSelectedVagueWord] = useState<'modern' | 'quickly' | 'simple'>('quickly');
  const [missingChecked, setMissingChecked] = useState<string[]>(['pages']);
  const [demoTwinConflict, setDemoTwinConflict] = useState(true);
  const [demoClaraActive, setDemoClaraActive] = useState(true);
  const [demoBriefChecks, setDemoBriefChecks] = useState([true, false, true]);
  const [demoCopied, setDemoCopied] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleCopyDemo = async () => {
    const ok = await copyTextToClipboard(
      'BriefReady – Example Scope Preview\n- Online Booking (Confirmed)\n- Target Launch Date (To be confirmed)'
    );
    if (!ok) {
      showToast('Unable to copy automatically. Select and copy manually.', 'error');
      return;
    }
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
      <BrandIntro />
      <ReadingProgressBar />
      <AmbientBackdrop variant="landing" />

      {/* Floating Rounded Glass Navbar */}
      <div className="sticky top-0 z-40 px-3 sm:px-6 pt-3">
        <header
          className={`max-w-[1200px] mx-auto rounded-2xl border br-glass transition-all duration-300 ${
            scrolled
              ? 'h-14 border-outline shadow-[var(--shadow-soft)] px-4 sm:px-5'
              : 'h-16 border-white/80 shadow-xs px-4 sm:px-6'
          } flex items-center justify-between gap-4 sm:gap-6`}
        >
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="cursor-pointer rounded-lg"
          >
            <BrandLogo />
          </button>

          <nav className="hidden lg:flex items-center gap-2 text-sm font-medium text-on-surface-muted">
            <a
              href="#how-it-works"
              onClick={jumpToPreview}
              className="br-nav-link px-3 py-1.5 hover:text-navy transition-colors whitespace-nowrap"
            >
              How It Works
            </a>
            <a
              href="#features"
              onClick={jumpToPreview}
              className="br-nav-link px-3 py-1.5 hover:text-navy transition-colors whitespace-nowrap"
            >
              Features
            </a>
            <a
              href="#intenttwin-preview"
              onClick={jumpToPreview}
              className="br-nav-link px-3 py-1.5 hover:text-navy transition-colors whitespace-nowrap"
            >
              IntentTwin
            </a>
            <button
              type="button"
              onClick={() => navigate('help')}
              className="br-nav-link px-3 py-1.5 hover:text-navy transition-colors whitespace-nowrap cursor-pointer"
            >
              Help
            </button>
          </nav>

          <div className="hidden lg:flex items-center gap-3 shrink-0">
            <DayNightSwitch size={10} />
            {isAuthenticated ? (
              <AnimatedButton
                onClick={() => navigate('dashboard')}
                className="px-4 py-2 rounded-xl text-sm whitespace-nowrap"
              >
                <span>Open Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </AnimatedButton>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate('login')}
                  className="px-3 py-1.5 text-sm font-medium text-on-surface-muted hover:text-navy transition-colors cursor-pointer whitespace-nowrap"
                >
                  Sign In
                </button>
                <AnimatedButton
                  onClick={() => navigate('signup')}
                  className="px-4 py-2 rounded-xl text-sm whitespace-nowrap"
                >
                  <span>Get Started</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </AnimatedButton>
              </>
            )}
          </div>

          <div className="lg:hidden flex items-center gap-1.5 shrink-0">
            <DayNightSwitch size={9} />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              className="p-2 rounded-xl text-on-surface-muted hover:bg-surface-subtle transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </header>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
              className="lg:hidden mt-2 max-w-[1200px] mx-auto rounded-2xl bg-surface-card border border-outline shadow-xl p-4 flex flex-col gap-1.5"
            >
              <a
                href="#how-it-works"
                onClick={jumpToPreview}
                className="px-3 py-2.5 text-sm font-medium rounded-xl hover:bg-surface-subtle"
              >
                How It Works
              </a>
              <a
                href="#features"
                onClick={jumpToPreview}
                className="px-3 py-2.5 text-sm font-medium rounded-xl hover:bg-surface-subtle"
              >
                Features
              </a>
              <a
                href="#intenttwin-preview"
                onClick={jumpToPreview}
                className="px-3 py-2.5 text-sm font-medium rounded-xl hover:bg-surface-subtle"
              >
                IntentTwin
              </a>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate('help');
                }}
                className="px-3 py-2.5 text-sm font-medium rounded-xl hover:bg-surface-subtle text-left cursor-pointer"
              >
                Help &amp; Docs
              </button>
              <div className="pt-2.5 mt-1 border-t border-outline flex items-center gap-2">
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
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <main className="flex-1">
        {/* HERO SECTION */}
        <section className="max-w-[1240px] mx-auto px-4 sm:px-6 pt-10 pb-14 lg:pt-18 lg:pb-22">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6">
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
                className="text-xs font-display font-bold text-primary mb-4"
              >
                BriefReady – IntentTwin · Team Fusion
              </motion.div>

              <h1 className="font-display font-extrabold text-[clamp(2.25rem,4.7vw,3.9rem)] leading-[1.08] tracking-[-0.03em] text-navy [text-wrap:balance]">
                {HERO_WORDS.map((word, idx) => (
                  <motion.span
                    key={word}
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, delay: 0.06 + idx * 0.055, ease: EASE_OUT_EXPO }}
                    className="inline-block mr-[0.26em]"
                  >
                    {word}{' '}
                  </motion.span>
                ))}
                <motion.span
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.3, ease: EASE_OUT_EXPO }}
                  className="relative inline-block mr-[0.24em] pb-1.5"
                >
                  <span className="br-gradient-text">clear project</span>
                  <motion.span
                    aria-hidden="true"
                    initial={{ scaleX: 0, opacity: 0 }}
                    animate={{ scaleX: 1, opacity: 1 }}
                    transition={{ duration: 0.72, delay: 0.52, ease: EASE_OUT_EXPO }}
                    style={{ transformOrigin: '0% 50%' }}
                    className="absolute bottom-[-0.04em] left-0 right-0 h-[3.5px] rounded-full bg-gradient-to-r from-primary via-mint-accent to-sky-accent"
                  />
                </motion.span>{' '}
                <motion.span
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.48, delay: 0.4, ease: EASE_OUT_EXPO }}
                  className="inline-block"
                >
                  briefs.
                </motion.span>
              </h1>

              <motion.p
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.48, delay: 0.46, ease: EASE_OUT_EXPO }}
                className="mt-6 text-[17px] leading-relaxed text-on-surface-muted max-w-xl"
              >
                Understand what your client actually means, highlight every gap against verbatim wording, and align expectations before development begins.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.48, delay: 0.54, ease: EASE_OUT_EXPO }}
                className="mt-8 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3"
              >
                {demoError && <span role="alert" className="block w-full text-sm text-red-600 py-2">{demoError}</span>}
                <MagneticButton
                  onClick={() =>
                    isAuthenticated
                      ? navigate('analyzer')
                      : void handleEnterDemo('analyzer')
                  }
                  className="br-btn-liquid group w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-navy via-primary-dark to-primary text-white text-sm font-semibold shadow-[var(--shadow-glow-teal)] whitespace-nowrap"
                >
                  <span>
                    {demoBusy && demoLoading === 'analyzer'
                      ? 'Opening Workspace...'
                      : isAuthenticated
                        ? 'Analyze a Request'
                        : 'Try BriefReady'}
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
                </MagneticButton>
                {isAuthenticated ? (
                  <button
                    type="button"
                    onClick={() => navigate('dashboard')}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-surface-card border border-outline text-navy text-sm font-semibold hover:border-primary/50 hover:bg-mint-tint/50 active:scale-[0.98] transition-all shadow-xs whitespace-nowrap cursor-pointer"
                  >
                    Open Workspace
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={demoLoading !== null}
                    onClick={() => void handleEnterDemo('dashboard')}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-surface-card border border-outline text-navy text-sm font-semibold hover:border-primary/50 hover:bg-mint-tint/50 active:scale-[0.98] transition-all shadow-xs whitespace-nowrap cursor-pointer disabled:opacity-60"
                  >
                    <FlaskConical className="w-4 h-4 text-primary shrink-0" />
                    {demoLoading === 'dashboard' ? 'Starting Demo...' : 'Open Demo Workspace'}
                  </button>
                )}
              </motion.div>

              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.72 }}
                className="mt-4 text-xs text-on-surface-muted"
              >
                {isAuthenticated
                  ? 'Your workspace is active. Jump right into analysis, scope diffs, acceptance tests, or dependency maps.'
                  : 'No signup needed. Choose Appointment booking, then Analyze Request to try the demo.'}
              </motion.p>
            </div>

            {/* Right: Interactive 3D-depth Chaos to Clarity Stage */}
            <motion.div
              initial={{ opacity: 0, y: 26, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.7, delay: 0.22, ease: EASE_OUT_EXPO }}
              className="lg:col-span-6"
            >
              <ChaosToClarityHero />
            </motion.div>
          </div>
        </section>

        {/* 6-STEP VISUAL STORYTELLING SEQUENCE (Natural scroll, zero hijacking) */}
        <section className="max-w-[1240px] mx-auto px-4 sm:px-6 py-12 lg:py-16">
          <RevealOnScroll className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div className="max-w-xl">
              <div className="text-xs font-display font-bold text-primary mb-2">
                From Chaos to Clarity
              </div>
              <h2 className="font-display font-bold text-[clamp(1.6rem,2.8vw,2.2rem)] leading-tight tracking-tight text-navy">
                Six steps between a vague email and a build-ready scope.
              </h2>
            </div>
            <span className="text-xs text-on-surface-muted">
              Every output links back to your client’s exact words.
            </span>
          </RevealOnScroll>

          <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3.5 relative">
            {STORY_STEPS.map((item) => (
              <StaggerItem
                key={item.step}
                className="relative p-4 rounded-2xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] hover:border-primary/40 transition-colors flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${item.accent}`}>
                    <item.Icon className="w-4 h-4" />
                  </div>
                  <span className="font-mono tabular-nums text-[11px] font-semibold text-on-surface-muted">
                    {item.step}
                  </span>
                </div>
                <div>
                  <h3 className="font-display font-bold text-sm text-navy">{item.title}</h3>
                  <p className="mt-1 text-xs text-on-surface-muted leading-relaxed">{item.caption}</p>
                </div>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </section>

        {/* INTERACTIVE BEFORE & AFTER COMPARISON */}
        <section id="how-it-works" className="scroll-mt-20 max-w-[1240px] mx-auto px-4 sm:px-6 py-14 lg:py-20">
          <RevealOnScroll className="max-w-2xl mb-8">
            <div className="text-xs font-display font-bold text-primary mb-2">Interactive Concept Preview</div>
            <h2 className="font-display font-bold text-[clamp(1.75rem,3vw,2.4rem)] leading-tight tracking-tight text-navy">
              See what your client actually told you.
            </h2>
            <p className="mt-2.5 text-base text-on-surface-muted">
              Drag the slider to compare a vague request against a structured, evidence-backed project brief format.
            </p>
          </RevealOnScroll>

          <RevealOnScroll delay={0.08}>
            <BeforeAfterSlider />
          </RevealOnScroll>
        </section>

        {/* INTERACTIVE ASYMMETRICAL BENTO FEATURES GRID */}
        <section id="features" className="scroll-mt-20 max-w-[1240px] mx-auto px-4 sm:px-6 py-14 lg:py-20">
          <RevealOnScroll className="max-w-2xl mb-10">
            <div className="text-xs font-display font-bold text-primary mb-2">Capabilities</div>
            <h2 className="font-display font-bold text-[clamp(1.75rem,3vw,2.4rem)] leading-tight tracking-tight text-navy">
              Six focused tools built to eliminate guesswork.
            </h2>
          </RevealOnScroll>

          <StaggerGrid className="grid md:grid-cols-12 gap-5">
            {/* 1. Evidence-Based Extraction */}
            <StaggerItem className="md:col-span-7">
              <SpotlightCard
                tilt
                className="h-full p-6 sm:p-7 rounded-3xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-elevated)] hover:border-primary/35 transition-all"
              >
                <div className="h-full flex flex-col justify-between gap-5">
                  <div>
                    <h3 className="font-display font-bold text-xl text-navy">Requirement Extraction</h3>
                    <p className="mt-1.5 text-sm text-on-surface-muted">
                      Click the source wording to trace how every confirmed requirement links back to verbatim client evidence.
                    </p>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3 items-stretch">
                    <button
                      type="button"
                      onClick={() => setHighlightedQuote((v) => !v)}
                      className="p-4 rounded-2xl bg-surface border border-outline text-left text-xs leading-relaxed cursor-pointer hover:border-primary/50 transition-colors"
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
                        highlightedQuote
                          ? 'bg-confirmed-bg/50 border-confirmed/40 shadow-xs'
                          : 'bg-surface border-outline'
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
                </div>
              </SpotlightCard>
            </StaggerItem>

            {/* 2. Ambiguity Detection */}
            <StaggerItem className="md:col-span-5">
              <SpotlightCard
                tilt
                className="h-full p-6 sm:p-7 rounded-3xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-elevated)] hover:border-unclear/40 transition-all"
              >
                <div className="h-full flex flex-col justify-between gap-4">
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
                  <motion.div
                    key={selectedVagueWord}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className="p-3.5 rounded-2xl bg-unclear-bg/45 border border-unclear/25 text-xs text-navy leading-relaxed flex items-start gap-2"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-unclear shrink-0 mt-0.5" />
                    <span>{VAGUE_EXPLANATIONS[selectedVagueWord]}</span>
                  </motion.div>
                </div>
              </SpotlightCard>
            </StaggerItem>

            {/* 3. Missing Decision Detection */}
            <StaggerItem className="md:col-span-5">
              <SpotlightCard
                tilt
                className="h-full p-6 sm:p-7 rounded-3xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-elevated)] hover:border-missing/35 transition-all"
              >
                <div className="h-full flex flex-col justify-between gap-4">
                  <div>
                    <h3 className="font-display font-bold text-xl text-navy">Missing Decisions</h3>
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
                          className="w-full p-2.5 rounded-xl bg-surface border border-outline flex items-center gap-2.5 text-left text-xs cursor-pointer hover:border-primary/40 transition-colors"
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
                </div>
              </SpotlightCard>
            </StaggerItem>

            {/* 4. IntentTwin Spotlight */}
            <StaggerItem className="md:col-span-7">
              <SpotlightCard
                tilt
                className="h-full p-6 sm:p-7 rounded-3xl bg-gradient-to-br from-navy-deep via-navy to-primary-dark text-white shadow-[var(--shadow-elevated)] border border-white/10"
              >
                <div className="h-full flex flex-col justify-between gap-5">
                  <div id="intenttwin-preview" className="scroll-mt-24 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-200 mb-1">
                        <GitCompareArrows className="w-4 h-4" />
                        Signature Feature (Optional)
                      </div>
                      <h3 className="font-display font-bold text-2xl text-white">IntentTwin Dual-Perspective</h3>
                      <p className="mt-1 text-sm text-slate-200/90 max-w-md">
                        Invite your client and developer to answer blind scenarios independently before revealing results.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDemoTwinConflict((v) => !v)}
                      className="px-3.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-semibold text-white whitespace-nowrap cursor-pointer self-start active:scale-[0.97] transition-all"
                    >
                      {demoTwinConflict ? 'Preview Aligned' : 'Preview Conflict'}
                    </button>
                  </div>

                  <div className="grid sm:grid-cols-3 gap-3 items-center">
                    <div className="p-3.5 rounded-2xl bg-navy-deep/40 border border-teal-200/30 backdrop-blur-xs">
                      <div className="text-[11px] font-semibold text-teal-200">Client</div>
                      <div className="text-xs font-bold text-white mt-1">Instant confirmation</div>
                    </div>
                    <div className="flex flex-col items-center justify-center gap-1.5 py-1">
                      <svg width="100%" height="16" viewBox="0 0 120 16" fill="none" aria-hidden="true">
                        <path
                          d="M4 8 H116"
                          stroke={demoTwinConflict ? '#FDE68A' : '#86EFAC'}
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          className={demoTwinConflict ? 'br-flow-dash' : undefined}
                        />
                        <circle
                          cx="60"
                          cy="8"
                          r="4"
                          fill={demoTwinConflict ? '#FBBF24' : '#4ADE80'}
                        />
                      </svg>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          demoTwinConflict
                            ? 'bg-navy-deep/65 text-amber-200 border-amber-300/35'
                            : 'bg-navy-deep/55 text-emerald-200 border-emerald-300/35'
                        }`}
                      >
                        {demoTwinConflict ? 'Conflict Detected' : 'Mutually Approved'}
                      </span>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-navy-deep/40 border border-sky-200/30 backdrop-blur-xs">
                      <div className="text-[11px] font-semibold text-sky-200">Developer</div>
                      <div className="text-xs font-bold text-white mt-1">
                        {demoTwinConflict ? 'Manual approval' : 'Instant confirmation'}
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => requireAuthNavigate('intenttwin')}
                      className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-navy-deep/40 hover:bg-navy-deep/60 border border-white/20 text-xs font-semibold text-white cursor-pointer active:scale-[0.97] transition-all"
                    >
                      Open IntentTwin Workspace
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </button>
                  </div>
                </div>
              </SpotlightCard>
            </StaggerItem>

            {/* 5. Clara Voice Assistant (Illustrative Preview) */}
            <StaggerItem className="md:col-span-6">
              <SpotlightCard
                tilt
                className="h-full p-6 sm:p-7 rounded-3xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-elevated)] hover:border-primary/35 transition-all"
              >
                <div className="h-full flex flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display font-bold text-xl text-navy">Clara Voice Assistant</h3>
                      <p className="mt-1.5 text-sm text-on-surface-muted">
                        Speak requirements aloud, upload call recordings, or ask Clara to summarize open brief questions.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDemoClaraActive((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-surface-subtle hover:bg-mint-soft text-xs font-semibold text-navy cursor-pointer shrink-0 transition-colors"
                    >
                      {demoClaraActive ? <Volume2 className="w-3.5 h-3.5 text-primary" /> : <Mic className="w-3.5 h-3.5 text-on-surface-muted" />}
                      {demoClaraActive ? 'Pause' : 'Preview'}
                    </button>
                  </div>

                  <div className="p-4 rounded-2xl bg-surface border border-outline flex items-center gap-4">
                    {/* Illustrative luminous voice orb */}
                    <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
                      {demoClaraActive && (
                        <span className="absolute inset-0 rounded-full border border-primary/35 br-pulse-ring" />
                      )}
                      <div
                        className={`relative w-12 h-12 rounded-full bg-gradient-to-br from-navy via-primary to-mint-accent overflow-hidden border border-white/35 flex items-center justify-center transition-shadow ${
                          demoClaraActive ? 'shadow-[var(--shadow-glow-teal)]' : 'opacity-80'
                        }`}
                      >
                        <div
                          className={`absolute inset-0 rounded-full bg-[conic-gradient(from_120deg,transparent_0%,rgba(255,255,255,0.3)_25%,rgba(94,234,212,0.45)_50%,transparent_75%)] ${
                            demoClaraActive ? 'br-orb-spin' : ''
                          }`}
                        />
                        <span className="relative z-10 w-2.5 h-2.5 rounded-full bg-white/90" />
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-display font-bold text-navy">Clara</span>
                        <span className="text-[11px] text-on-surface-muted">· Illustrative preview</span>
                      </div>
                      <p className="text-xs text-on-surface-muted mt-0.5 truncate">
                        “Who owns copy and images before launch?”
                      </p>
                      <div className="mt-2">
                        <AnimatedWaveform active={demoClaraActive} bars={12} colorClass="bg-primary" />
                      </div>
                    </div>
                  </div>
                </div>
              </SpotlightCard>
            </StaggerItem>

            {/* 6. Project Brief Assembly */}
            <StaggerItem className="md:col-span-6">
              <SpotlightCard
                tilt
                className="h-full p-6 sm:p-7 rounded-3xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-elevated)] hover:border-primary/35 transition-all"
              >
                <div className="h-full flex flex-col justify-between gap-4">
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
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-surface-subtle hover:bg-mint-soft text-xs font-semibold text-navy cursor-pointer shrink-0 transition-colors"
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
                        className="w-full flex items-center gap-2.5 p-2.5 rounded-xl bg-surface/60 hover:bg-surface border border-transparent hover:border-outline cursor-pointer text-left transition-colors"
                      >
                        <input type="checkbox" readOnly checked={demoBriefChecks[idx]} className="rounded text-primary" />
                        <span className={demoBriefChecks[idx] ? 'line-through text-on-surface-muted' : 'text-navy font-medium'}>
                          {txt}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </SpotlightCard>
            </StaggerItem>
          </StaggerGrid>
        </section>

        {/* ROUND 3 PROJECT VALIDATION SHOWCASE */}
        <section className="max-w-[1240px] mx-auto px-4 sm:px-6 pb-16">
          <RevealOnScroll className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div className="max-w-2xl">
              <div className="text-xs font-display font-bold text-primary mb-2">
                Round 3 · End-to-End Project Validation (Illustrative Overview)
              </div>
              <h2 className="font-display font-bold text-[clamp(1.6rem,2.8vw,2.2rem)] leading-tight tracking-tight text-navy">
                From initial scope to change control, test readiness, and blocker maps.
              </h2>
            </div>
            <span className="text-xs text-on-surface-muted">
              Every module shares the same project and requirement IDs.
            </span>
          </RevealOnScroll>

          <StaggerGrid className="grid md:grid-cols-3 gap-5">
            <StaggerItem className="p-6 rounded-3xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] hover:border-primary/40 transition-colors flex flex-col gap-3">
              <div className="w-10 h-10 rounded-xl bg-mint-soft text-primary flex items-center justify-center">
                <GitBranch className="w-5 h-5" />
              </div>
              <h3 className="font-display font-bold text-lg text-navy">Scope Intelligence &amp; Versions</h3>
              <p className="text-sm text-on-surface-muted leading-relaxed">
                Compare follow-up client messages in Additional or Replacement mode, spot contradictions like payment reversals, approve partial changes, and preserve immutable version snapshots.
              </p>
            </StaggerItem>
            <StaggerItem className="p-6 rounded-3xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] hover:border-primary/40 transition-colors flex flex-col gap-3">
              <div className="w-10 h-10 rounded-xl bg-confirmed-bg text-confirmed flex items-center justify-center">
                <ClipboardCheck className="w-5 h-5" />
              </div>
              <h3 className="font-display font-bold text-lg text-navy">Acceptance &amp; Testing</h3>
              <p className="text-sm text-on-surface-muted leading-relaxed">
                Generate Given–When–Then criteria from confirmed requirements, create traceable test cases starting at Not Run, track exact coverage/pass rates, and export CSV or print reports.
              </p>
            </StaggerItem>
            <StaggerItem className="p-6 rounded-3xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] hover:border-primary/40 transition-colors flex flex-col gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-soft text-information flex items-center justify-center">
                <Workflow className="w-5 h-5" />
              </div>
              <h3 className="font-display font-bold text-lg text-navy">Dependency Map &amp; Blockers</h3>
              <p className="text-sm text-on-surface-muted leading-relaxed">
                Visualize interactive requirement links with cycle detection, direct vs. indirect blockers, unconfirmed AI suggestions in dashed purple, and an accessible mobile list view.
              </p>
            </StaggerItem>
          </StaggerGrid>
        </section>

        {/* Bottom CTA */}
        <section className="max-w-[1240px] mx-auto px-4 sm:px-6 pb-20">
          <RevealOnScroll>
            <div className="p-8 sm:p-12 rounded-3xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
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
                <AnimatedButton
                  onClick={() =>
                    isAuthenticated
                      ? navigate('analyzer')
                      : void handleEnterDemo('analyzer')
                  }
                  className="px-6 py-3.5 rounded-2xl text-sm"
                >
                  <span>{isAuthenticated ? 'Analyze a Request' : 'Try BriefReady'}</span>
                  <ArrowRight className="w-4 h-4" />
                </AnimatedButton>
              </div>
            </div>
          </RevealOnScroll>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-outline bg-surface-card/80 py-8">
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
