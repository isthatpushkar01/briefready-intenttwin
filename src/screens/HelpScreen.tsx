import {
  ShieldCheck,
  GitCompareArrows,
  Gauge,
  Lock,
  ArrowLeft,
  ArrowRight,
  FileCheck2,
  Mail,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { useApp } from '../context/AppContext';

export function HelpScreen() {
  const { isAuthenticated, navigate, requireAuthNavigate } = useApp();

  const content = (
    <div className="max-w-4xl mx-auto flex flex-col gap-8">
      <div>
        <div className="text-xs font-semibold text-primary mb-1">Documentation &amp; Transparency</div>
        <h1 className="font-display font-extrabold text-[clamp(1.75rem,3vw,2.35rem)] text-navy tracking-tight">
          How BriefReady – IntentTwin Works
        </h1>
        <p className="mt-2 text-sm sm:text-base text-on-surface-muted max-w-2xl leading-relaxed">
          BriefReady turns raw client messages into evidence-backed project briefs without inventing deadlines,
          budgets, technical stacks, or stakeholder answers.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-5">
        <div className="p-6 rounded-2xl bg-surface-card border border-outline shadow-[var(--shadow-soft)]">
          <FileCheck2 className="w-5 h-5 text-primary mb-3" />
          <h2 className="font-display font-bold text-base text-navy">Strict Verbatim Evidence</h2>
          <p className="mt-2 text-sm text-on-surface-muted leading-relaxed">
            Every quote attached to a <strong>Confirmed</strong>, <strong>Unclear</strong>, or <strong>Excluded</strong>{' '}
            requirement is checked server-side against your exact client message. Missing items never receive fabricated quotes.
            Uncertain interpretations are flagged for human review.
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-surface-card border border-outline shadow-[var(--shadow-soft)]">
          <GitCompareArrows className="w-5 h-5 text-primary mb-3" />
          <h2 className="font-display font-bold text-base text-navy">Optional IntentTwin Blind Review</h2>
          <p className="mt-2 text-sm text-on-surface-muted leading-relaxed">
            You can invite a client or developer using an expiring, revocable link. Each role submits their interpretation
            independently. Responses remain sealed in database security rules until both stakeholders submit, preventing anchoring bias.
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-surface-card border border-outline shadow-[var(--shadow-soft)]">
          <Gauge className="w-5 h-5 text-primary mb-3" />
          <h2 className="font-display font-bold text-base text-navy">Honest Readiness Formula</h2>
          <p className="mt-2 text-sm text-on-surface-muted leading-relaxed">
            Readiness is computed as{' '}
            <code className="px-1.5 py-0.5 rounded bg-surface-subtle text-xs font-mono text-navy">
              Resolved Applicable Decisions ÷ Total Applicable Decisions × 100
            </code>
            . Explicitly excluded items are not counted. If no decisions exist yet, the project shows{' '}
            <strong>Not assessed yet</strong>. Deliverable checkboxes track execution separately.
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-surface-card border border-outline shadow-[var(--shadow-soft)]">
          <Lock className="w-5 h-5 text-primary mb-3" />
          <h2 className="font-display font-bold text-base text-navy">Privacy &amp; Data Boundaries</h2>
          <p className="mt-2 text-sm text-on-surface-muted leading-relaxed">
            All project data is scoped to authenticated accounts and invited project members. Your AI analysis key stays
            strictly on the server. Avoid pasting passwords, API keys, or regulated personal information into client requests.
          </p>
        </div>
      </div>

      <div className="p-6 rounded-2xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-confirmed" />
          <h2 className="font-display font-bold text-base text-navy">Separate Role Approvals</h2>
        </div>
        <p className="text-sm text-on-surface-muted leading-relaxed">
          In the Conflict Resolution Center, a single account cannot approve both the Client and Developer roles for the
          same decision. Updating a proposed resolution increments its version and clears prior approvals so both sides
          must explicitly confirm the revised wording.
        </p>
      </div>

      <div className="p-6 rounded-2xl bg-mint-tint/60 border border-mint-accent/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Mail className="w-5 h-5 text-primary shrink-0 mt-0.5" />
          <div>
            <div className="font-display font-bold text-sm text-navy">Team Fusion · Clarify before you create.</div>
            <p className="text-xs text-on-surface-muted mt-0.5">
              Ready to analyze a real client email or project note?
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => requireAuthNavigate('analyzer')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-white text-sm font-semibold hover:bg-primary transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          Analyze a Request
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  if (isAuthenticated) {
    return <WorkspaceLayout breadcrumb="Help & Guide">{content}</WorkspaceLayout>;
  }

  return (
    <div className="min-h-screen bg-surface flex flex-col">
      <header className="h-16 bg-surface-card border-b border-outline px-4 sm:px-8 flex items-center justify-between gap-4">
        <button type="button" onClick={() => navigate('landing')} className="cursor-pointer">
          <BrandLogo showTwin />
        </button>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-on-surface-muted hover:text-navy cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Home
          </button>
          <button
            type="button"
            onClick={() => navigate('login')}
            className="px-4 py-2 rounded-xl bg-navy text-white text-xs sm:text-sm font-semibold hover:bg-primary transition-colors cursor-pointer"
          >
            Sign In
          </button>
        </div>
      </header>
      <main className="flex-1 px-4 sm:px-8 py-10">{content}</main>
    </div>
  );
}
