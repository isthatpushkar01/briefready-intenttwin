import { ArrowLeft, ArrowRight, FileText, Info, CheckCircle2, AlertTriangle, HelpCircle, Scale } from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { useApp } from '../context/AppContext';
import { computeReadiness } from '../data/seed';

export function ReadinessOverviewScreen() {
  const { activeProject, navigate, setActiveScenarioId } = useApp();
  const stats = computeReadiness(activeProject);

  const unresolvedItems = [
    ...activeProject.requirements
      .filter((r) => r.classification === 'unclear' || r.classification === 'missing')
      .map((r) => ({
        id: r.id,
        title: r.title,
        kind: r.classification === 'unclear' ? 'Unclear Requirement' : 'Missing Decision',
        tone: r.classification === 'unclear' ? 'bg-unclear-bg text-on-unclear-bg' : 'bg-missing-bg text-on-missing-bg',
        route: 'analysis' as const,
        scenarioId: null as string | null,
      })),
    ...activeProject.scenarios
      .filter(
        (s) => s.revealed && s.clientAnswer && s.devAnswer && s.clientAnswer !== s.devAnswer && !s.resolved
      )
      .map((s) => ({
        id: s.id,
        title: s.question,
        kind: 'Unresolved Conflict',
        tone: 'bg-conflict-bg text-on-conflict-bg',
        route: 'conflicts' as const,
        scenarioId: s.id,
      })),
  ];

  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (stats.percentage / 100) * circumference;

  return (
    <WorkspaceLayout
      breadcrumb="Brief Readiness Overview"
      headerRight={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('analysis')}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-outline bg-surface-card text-xs font-semibold text-on-surface hover:bg-surface-subtle cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Analysis
          </button>
          <button
            type="button"
            onClick={() => navigate('brief')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-teal cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            Open Editable Brief
          </button>
        </div>
      }
    >
      <div className="max-w-5xl mx-auto flex flex-col gap-6 br-fade-up">
        <div>
          <div className="text-xs font-semibold text-primary mb-1">
            Decision Completion Tracker · {activeProject.name}
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-on-surface tracking-tight">
            Brief Readiness Overview
          </h1>
          <p className="mt-1 text-sm text-on-surface-muted">
            You can generate a draft brief at any time; unresolved items remain clearly flagged as{' '}
            <strong>To be confirmed</strong>.
          </p>
        </div>

        {/* Hero Completion Card */}
        <div className="p-6 sm:p-8 rounded-2xl bg-surface-card border border-outline grid md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-4 flex flex-col items-center justify-center">
            <div className="relative w-36 h-36">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 140 140">
                <circle cx="70" cy="70" r={radius} fill="none" stroke="#EEF1F0" strokeWidth="12" />
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="#0F766E"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={offset}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display font-extrabold text-3xl text-on-surface tabular-nums">
                  {stats.percentage}%
                </span>
                <span className="text-[11px] text-on-surface-muted">resolved</span>
              </div>
            </div>
            <div className="mt-3 text-xs font-medium text-on-surface-muted tabular-nums">
              {stats.resolvedCount} of {stats.totalIdentified} identified items resolved
            </div>
          </div>

          <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-surface border border-outline">
              <div className="flex items-center gap-1.5 text-xs text-on-confirmed-bg font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 text-confirmed" />
                Confirmed
              </div>
              <div className="mt-1 font-display font-bold text-2xl text-on-surface tabular-nums">
                {stats.confirmedCount}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-surface border border-outline">
              <div className="flex items-center gap-1.5 text-xs text-on-mint-accent font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
                Mutually Approved
              </div>
              <div className="mt-1 font-display font-bold text-2xl text-on-surface tabular-nums">
                {stats.mutuallyApprovedCount}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-surface border border-outline">
              <div className="flex items-center gap-1.5 text-xs text-on-unclear-bg font-medium">
                <AlertTriangle className="w-3.5 h-3.5 text-unclear" />
                Unclear
              </div>
              <div className="mt-1 font-display font-bold text-2xl text-on-surface tabular-nums">
                {stats.unclearCount}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-surface border border-outline">
              <div className="flex items-center gap-1.5 text-xs text-on-missing-bg font-medium">
                <HelpCircle className="w-3.5 h-3.5 text-missing" />
                Missing
              </div>
              <div className="mt-1 font-display font-bold text-2xl text-on-surface tabular-nums">
                {stats.missingCount}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-surface border border-outline">
              <div className="flex items-center gap-1.5 text-xs text-on-conflict-bg font-medium">
                <Scale className="w-3.5 h-3.5 text-on-conflict-bg" />
                Conflicts
              </div>
              <div className="mt-1 font-display font-bold text-2xl text-on-surface tabular-nums">
                {stats.conflictCount}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-surface border border-outline">
              <div className="text-xs text-on-surface-muted font-medium">Excluded Scope</div>
              <div className="mt-1 font-display font-bold text-2xl text-on-surface tabular-nums">
                {stats.excludedCount}
              </div>
            </div>
          </div>
        </div>

        {/* Unresolved Items List */}
        <section className="p-6 rounded-2xl bg-surface-card border border-outline flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-lg text-on-surface">
                Unresolved Items Requiring Attention
              </h2>
              <p className="text-xs text-on-surface-muted">
                Open any item directly in its workspace to confirm or align with stakeholders.
              </p>
            </div>
            <span className="text-xs font-semibold text-on-surface-muted tabular-nums">
              {unresolvedItems.length} remaining
            </span>
          </div>

          {unresolvedItems.length === 0 ? (
            <div className="p-6 rounded-xl bg-confirmed-bg/50 border border-confirmed/20 flex items-center gap-3 text-sm text-on-confirmed-bg">
              <CheckCircle2 className="w-5 h-5 text-confirmed shrink-0" />
              <span>All identified items are confirmed or mutually approved. Your brief is ready for handoff.</span>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-outline">
              {unresolvedItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.scenarioId) setActiveScenarioId(item.scenarioId);
                    navigate(item.route);
                  }}
                  className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4 text-left hover:opacity-80 transition-opacity cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-on-surface truncate">{item.title}</div>
                    <div className="mt-1">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${item.tone}`}>
                        {item.kind}
                      </span>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary shrink-0">
                    Resolve
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Transparent Formula Explanation */}
        <div className="grid md:grid-cols-2 gap-4">
          <div className="p-5 rounded-2xl bg-surface-card border border-outline">
            <h3 className="font-display font-bold text-sm text-on-surface mb-2">
              How Readiness Is Calculated
            </h3>
            <p className="text-xs font-mono bg-surface p-3 rounded-xl border border-outline text-on-surface">
              Readiness % = (Confirmed + Mutually Approved) ÷ Total Identified Items
            </p>
            <ul className="mt-3 text-xs text-on-surface-muted flex flex-col gap-1 tabular-nums">
              <li>
                • <strong>Resolved:</strong> {stats.resolvedCount} ({stats.confirmedCount} Confirmed +{' '}
                {stats.mutuallyApprovedCount} Mutually Approved)
              </li>
              <li>
                • <strong>Unresolved:</strong> {stats.unresolvedCount} ({stats.unclearCount} Unclear +{' '}
                {stats.missingCount} Missing + {stats.conflictCount} Conflict)
              </li>
              <li>
                • <strong>Total Identified:</strong> {stats.totalIdentified}
              </li>
            </ul>
          </div>

          <div className="p-5 rounded-2xl bg-mint-tint border border-mint-accent flex items-start gap-3">
            <Info className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div>
              <h3 className="font-display font-bold text-sm text-on-mint-accent">
                Not an AI Accuracy Score
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-on-surface-muted leading-relaxed">
                This metric is a transparent workflow completion tracker based on your explicit confirmations and
                IntentTwin approvals — not a scientifically validated AI confidence or accuracy score.
              </p>
            </div>
          </div>
        </div>
      </div>
    </WorkspaceLayout>
  );
}
