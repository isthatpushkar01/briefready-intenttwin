import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  GitCompareArrows,
  FileText,
  ShieldCheck,
  Menu,
  X,
  ChevronRight,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useApp } from '../context/AppContext';

export function LandingScreen() {
  const { navigate, continueAsGuest, openProject, projects } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activePipelineStep, setActivePipelineStep] = useState<number>(2);

  const pipelineSteps = [
    { label: 'Client Message', desc: 'Paste raw email, chat, or meeting note' },
    { label: 'AI Analysis', desc: 'Extracts explicit scope & flags vague phrasing' },
    { label: 'Classification', desc: 'Confirmed, Unclear, Missing, or Excluded' },
    { label: 'Validated Brief', desc: 'Editable 14-section brief backed by quotes' },
  ];

  const hiddenAssumptions = [
    {
      title: 'Page Count',
      question: 'Is this a single landing page, or a multi-page site with services, pricing, and staff profiles?',
    },
    {
      title: 'Content Ownership',
      question: 'Will the client deliver copy and photos, or is content creation part of the quote?',
    },
    {
      title: 'Approval Workflow',
      question: 'Does a 4 PM booking confirm immediately, or stay pending until staff review?',
    },
    {
      title: 'Privacy Scope',
      question: 'What exact privacy standard applies to patient contact details and appointment notes?',
    },
  ];

  const handleTryDemo = () => {
    continueAsGuest();
    openProject(projects[0]?.id || 'proj-northstar', 'analysis');
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      {/* Top Bar — 3 zones */}
      <header className="sticky top-0 z-40 h-16 bg-surface/90 backdrop-blur border-b border-outline">
        <div className="max-w-[1240px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal rounded-lg"
          >
            <BrandLogo />
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-on-surface-muted">
            <a href="#product" className="hover:text-on-surface transition-colors whitespace-nowrap shrink-0">
              Product
            </a>
            <a href="#features" className="hover:text-on-surface transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-on-surface transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <button
              type="button"
              onClick={handleTryDemo}
              className="hover:text-on-surface transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Try Demo
            </button>
          </nav>

          <div className="hidden md:flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => navigate('login')}
              className="text-sm font-medium text-on-surface-muted hover:text-on-surface transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => navigate('signup')}
              className="px-4 py-2 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary-teal transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Get Started
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            className="md:hidden p-2 rounded-lg text-on-surface-muted hover:bg-surface-subtle cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-surface-card border-b border-outline px-4 py-4 flex flex-col gap-3 shadow-md">
            <a href="#product" onClick={() => setMobileMenuOpen(false)} className="text-sm font-medium py-1.5">
              Product
            </a>
            <a href="#features" onClick={() => setMobileMenuOpen(false)} className="text-sm font-medium py-1.5">
              Features
            </a>
            <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)} className="text-sm font-medium py-1.5">
              How It Works
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                handleTryDemo();
              }}
              className="text-left text-sm font-medium py-1.5 cursor-pointer"
            >
              Try Demo
            </button>
            <div className="pt-2 border-t border-outline flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate('login');
                }}
                className="flex-1 py-2.5 rounded-xl border border-outline text-sm font-semibold cursor-pointer"
              >
                Log in
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate('signup');
                }}
                className="flex-1 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-semibold cursor-pointer"
              >
                Get Started
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section id="product" className="max-w-[1240px] mx-auto px-4 sm:px-6 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 br-hero-enter">
              <p className="text-sm font-semibold text-primary mb-3">
                Requirement Analysis &amp; IntentTwin Alignment
              </p>
              <h1 className="font-display font-extrabold text-[36px] sm:text-[48px] lg:text-[54px] leading-[1.08] tracking-[-0.03em] text-on-surface [text-wrap:balance]">
                Understand Before You Build.
              </h1>
              <p className="mt-5 text-[17px] leading-relaxed text-on-surface-muted max-w-xl">
                Turn vague client messages into clear, evidence-backed project briefs and discover conflicting
                expectations before development begins.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    continueAsGuest();
                    navigate('analyzer');
                  }}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary-teal transition-colors cursor-pointer shadow-xs"
                >
                  Analyze a Request
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleTryDemo}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-surface-card border border-outline text-on-surface text-sm font-semibold hover:border-outline-strong hover:bg-surface-subtle/50 transition-colors cursor-pointer"
                >
                  Try Interactive Demo
                </button>
              </div>
              <p className="mt-4 text-xs text-on-surface-muted">
                No registration required to analyze a request or test IntentTwin in guest mode.
              </p>
            </div>

            {/* Hero Interactive Evidence Showcase */}
            <div className="lg:col-span-6 br-hero-enter">
              <div className="bg-surface-card border border-outline rounded-2xl p-5 sm:p-6 shadow-sm">
                {/* Interactive Step Tabs */}
                <div className="flex items-center gap-1 p-1 bg-surface-subtle rounded-xl mb-5 overflow-x-auto">
                  {pipelineSteps.map((step, idx) => (
                    <button
                      key={step.label}
                      type="button"
                      onClick={() => setActivePipelineStep(idx)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex-1 ${
                        activePipelineStep === idx
                          ? 'bg-surface-card text-primary shadow-xs'
                          : 'text-on-surface-muted hover:text-on-surface'
                      }`}
                    >
                      {idx + 1}. {step.label}
                    </button>
                  ))}
                </div>

                {/* Client Message Snippet */}
                <div className="p-4 rounded-xl bg-mint-tint border border-mint-accent mb-4">
                  <div className="text-xs font-semibold text-on-mint-accent mb-1">Client Message</div>
                  <p className="text-sm text-on-surface leading-relaxed">
                    “Need a clean booking site for our clinic with appointment booking, and deliver it quickly.”
                  </p>
                </div>

                {/* Classification Output */}
                <div className="flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-4 p-3.5 rounded-xl border border-outline bg-surface">
                    <div>
                      <div className="text-sm font-semibold text-on-surface">Appointment Booking Feature</div>
                      <div className="text-xs text-on-surface-muted mt-0.5">
                        Evidence: “with appointment booking”
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-on-confirmed-bg shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5 text-confirmed" />
                      Confirmed
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-4 p-3.5 rounded-xl border border-outline bg-surface">
                    <div>
                      <div className="text-sm font-semibold text-on-surface">Delivery Timeline</div>
                      <div className="text-xs text-on-surface-muted mt-0.5">
                        Evidence: “deliver it quickly” — exact date undefined
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-on-unclear-bg shrink-0">
                      <AlertTriangle className="w-3.5 h-3.5 text-unclear" />
                      Unclear
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-4 p-3.5 rounded-xl border border-outline bg-surface">
                    <div>
                      <div className="text-sm font-semibold text-on-surface">Booking Approval Workflow</div>
                      <div className="text-xs text-on-surface-muted mt-0.5">
                        Status: To be confirmed — no source quotation found
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-on-missing-bg shrink-0">
                      <HelpCircle className="w-3.5 h-3.5 text-missing" />
                      Missing
                    </span>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-outline flex items-center justify-between text-xs text-on-surface-muted">
                  <span>{pipelineSteps[activePipelineStep].desc}</span>
                  <button
                    type="button"
                    onClick={handleTryDemo}
                    className="inline-flex items-center gap-1 font-semibold text-primary hover:underline cursor-pointer shrink-0 ml-3"
                  >
                    Open Workspace
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Problem Framing Section */}
        <section className="bg-surface-card border-y border-outline py-16 lg:py-20">
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="font-display font-bold text-[28px] sm:text-[34px] leading-tight tracking-tight text-on-surface [text-wrap:balance]">
                One vague sentence. Four costly assumptions.
              </h2>
              <p className="mt-3 text-base text-on-surface-muted">
                When teams start building from unverified chat or email messages, hidden gaps turn into mid-project scope
                disputes.
              </p>
            </div>

            <div className="mt-8 p-5 rounded-2xl bg-surface border border-outline">
              <div className="text-xs font-medium text-on-surface-muted mb-1">Example Client Request</div>
              <p className="font-display font-semibold text-lg sm:text-xl text-on-surface">
                “Build a modern website with appointment booking and deliver it quickly.”
              </p>
            </div>

            <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {hiddenAssumptions.map((item, idx) => (
                <div key={item.title} className="p-5 rounded-2xl border border-outline bg-surface-card">
                  <div className="text-xs font-mono font-medium text-primary tabular-nums mb-2">
                    0{idx + 1}.
                  </div>
                  <h3 className="font-display font-semibold text-base text-on-surface">{item.title}</h3>
                  <p className="mt-2 text-sm text-on-surface-muted leading-relaxed">{item.question}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Core Capabilities */}
        <section id="features" className="max-w-[1240px] mx-auto px-4 sm:px-6 py-16 lg:py-24">
          <div className="max-w-2xl mb-10">
            <h2 className="font-display font-bold text-[28px] sm:text-[34px] leading-tight tracking-tight text-on-surface">
              Evidence-first clarity from intake to kickoff.
            </h2>
            <p className="mt-3 text-base text-on-surface-muted">
              Every requirement traces back to an exact client quote — or stays flagged as To be confirmed until
              aligned.
            </p>
          </div>

          <div className="grid md:grid-cols-12 gap-6">
            <div className="md:col-span-7 p-6 sm:p-8 rounded-2xl bg-surface-card border border-outline flex flex-col justify-between">
              <div>
                <ShieldCheck className="w-6 h-6 text-primary mb-4" />
                <h3 className="font-display font-bold text-xl text-on-surface">
                  01. Verifiable Evidence Classification
                </h3>
                <p className="mt-2 text-sm sm:text-base text-on-surface-muted leading-relaxed max-w-xl">
                  Click any extracted requirement to highlight the exact verbatim sentence inside the client’s original
                  message. Ambiguous phrases and missing decisions are separated automatically instead of silently
                  promoted into your scope.
                </p>
              </div>
              <div className="mt-6 pt-5 border-t border-outline grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                <div>
                  <div className="font-semibold text-on-confirmed-bg">Confirmed</div>
                  <div className="text-xs text-on-surface-muted mt-0.5">Verbatim quote</div>
                </div>
                <div>
                  <div className="font-semibold text-on-unclear-bg">Unclear</div>
                  <div className="text-xs text-on-surface-muted mt-0.5">Vague phrase</div>
                </div>
                <div>
                  <div className="font-semibold text-on-missing-bg">Missing</div>
                  <div className="text-xs text-on-surface-muted mt-0.5">No quote found</div>
                </div>
                <div>
                  <div className="font-semibold text-on-surface">Excluded</div>
                  <div className="text-xs text-on-surface-muted mt-0.5">Out of Phase 1</div>
                </div>
              </div>
            </div>

            <div className="md:col-span-5 p-6 sm:p-8 rounded-2xl bg-mint-tint border border-mint-accent flex flex-col justify-between">
              <div>
                <GitCompareArrows className="w-6 h-6 text-primary mb-4" />
                <h3 className="font-display font-bold text-xl text-on-surface">
                  02. IntentTwin Blind Review
                </h3>
                <p className="mt-2 text-sm sm:text-base text-on-surface-muted leading-relaxed">
                  Clients and developers answer concrete scenario prompts independently on the same device before
                  answers are revealed — catching expectation mismatches before code is written.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  continueAsGuest();
                  openProject(projects[0]?.id || 'proj-northstar', 'intenttwin');
                }}
                className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline cursor-pointer self-start"
              >
                Try IntentTwin Review
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="md:col-span-5 p-6 sm:p-8 rounded-2xl bg-surface-card border border-outline">
              <FileText className="w-6 h-6 text-primary mb-4" />
              <h3 className="font-display font-bold text-xl text-on-surface">
                03. Editable 14-Section Briefs
              </h3>
              <p className="mt-2 text-sm text-on-surface-muted leading-relaxed">
                Edit every section inline with undo/redo, provenance labels, deliverable checklists, print preview, and
                clean Markdown or PDF export.
              </p>
            </div>

            <div className="md:col-span-7 p-6 sm:p-8 rounded-2xl bg-surface-card border border-outline flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div>
                <h3 className="font-display font-bold text-xl text-on-surface">
                  04. Transparent Readiness Tracking
                </h3>
                <p className="mt-2 text-sm text-on-surface-muted leading-relaxed max-w-md">
                  Track exactly what percentage of identified decisions are confirmed or mutually approved — never a
                  black-box accuracy score.
                </p>
              </div>
              <div className="shrink-0 sm:text-right">
                <div className="font-display font-extrabold text-3xl text-primary tabular-nums">100%</div>
                <div className="text-xs text-on-surface-muted mt-1">Traceable to client sign-off</div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="bg-surface-card border-t border-outline py-16 lg:py-20">
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
              <div className="max-w-xl">
                <h2 className="font-display font-bold text-[28px] sm:text-[34px] leading-tight tracking-tight text-on-surface">
                  How BriefReady fits your kickoff.
                </h2>
                <p className="mt-2 text-base text-on-surface-muted">
                  From raw message to mutually approved project brief in four focused steps.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  continueAsGuest();
                  navigate('analyzer');
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary-teal transition-colors cursor-pointer shrink-0 self-start"
              >
                Analyze a Request
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                { num: '01', title: 'Paste Client Message', desc: 'Drop in an email, Slack thread, or brief note — or pick an illustrative template.' },
                { num: '02', title: 'Review Evidence', desc: 'Verify Confirmed, Unclear, Missing, and Excluded requirements side-by-side with exact quotes.' },
                { num: '03', title: 'Align with IntentTwin', desc: 'Run blind scenario checks and resolve conflicting expectations with mutual approval.' },
                { num: '04', title: 'Export Draft Brief', desc: 'Refine the structured brief, verify readiness, and share a crisp kickoff document.' },
              ].map((step) => (
                <div key={step.num} className="pt-4 border-t border-outline">
                  <div className="font-mono text-xs font-semibold text-primary tabular-nums">{step.num}</div>
                  <h3 className="mt-2 font-display font-semibold text-base text-on-surface">{step.title}</h3>
                  <p className="mt-1.5 text-sm text-on-surface-muted leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="bg-surface border-t border-outline py-8">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandLogo showTwin />
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-on-surface-muted">
            <button type="button" onClick={() => navigate('dashboard')} className="hover:text-on-surface cursor-pointer">
              Workspace Overview
            </button>
            <button type="button" onClick={() => navigate('analyzer')} className="hover:text-on-surface cursor-pointer">
              Request Analyzer
            </button>
            <button type="button" onClick={() => navigate('login')} className="hover:text-on-surface cursor-pointer">
              Log in
            </button>
            <button type="button" onClick={() => navigate('signup')} className="hover:text-on-surface cursor-pointer">
              Create Account
            </button>
            <span>© 2026 BriefReady – IntentTwin</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
