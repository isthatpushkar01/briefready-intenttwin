import { useState } from 'react';
import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Gauge,
} from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { useApp } from '../context/AppContext';

export function ConflictResolutionScreen() {
  const {
    activeProject,
    activeScenarioId,
    updateScenarioResolution,
    navigate,
    showToast,
  } = useApp();

  const conflictScenario =
    activeProject.scenarios.find((s) => s.id === activeScenarioId) ||
    activeProject.scenarios.find(
      (s) => s.revealed && s.clientAnswer && s.devAnswer && s.clientAnswer !== s.devAnswer && !s.resolved
    ) ||
    activeProject.scenarios[0];

  const [proposedDecision, setProposedDecision] = useState(
    conflictScenario?.proposedDecision ||
      'Confirm routine appointments immediately, and hold specialist consultations as pending for front-desk approval within 2 business hours.'
  );
  const [givenText, setGivenText] = useState(
    conflictScenario?.givenWhenThen?.given || 'A patient selects an available 4:00 PM slot and submits contact info'
  );
  const [whenText, setWhenText] = useState(
    conflictScenario?.givenWhenThen?.when || 'The appointment is confirmed by system or front-desk staff'
  );
  const [thenText, setThenText] = useState(
    conflictScenario?.givenWhenThen?.then || 'The slot locks and sends an automated email with a 24-hour reschedule link.'
  );

  if (!conflictScenario) {
    return (
      <WorkspaceLayout breadcrumb="Conflict Resolution Center">
        <div className="p-10 rounded-2xl bg-surface-card border border-outline text-center">
          <h1 className="font-display font-bold text-xl text-on-surface">No conflicts to resolve</h1>
          <p className="mt-2 text-sm text-on-surface-muted">
            Run an IntentTwin review first to check for divergent client and developer expectations.
          </p>
          <button
            type="button"
            onClick={() => navigate('intenttwin')}
            className="mt-4 px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-semibold cursor-pointer"
          >
            Open IntentTwin
          </button>
        </div>
      </WorkspaceLayout>
    );
  }

  const clientOpt = conflictScenario.options.find((o) => o.id === conflictScenario.clientAnswer);
  const devOpt = conflictScenario.options.find((o) => o.id === conflictScenario.devAnswer);
  const clientApproved = Boolean(conflictScenario.clientApproved);
  const devApproved = Boolean(conflictScenario.devApproved);
  const bothApproved = clientApproved && devApproved;

  const toggleApproval = (role: 'client' | 'dev') => {
    const nextClient = role === 'client' ? !clientApproved : clientApproved;
    const nextDev = role === 'dev' ? !devApproved : devApproved;
    updateScenarioResolution(conflictScenario.id, {
      proposedDecision,
      givenWhenThen: { given: givenText, when: whenText, then: thenText },
      clientApproved: nextClient,
      devApproved: nextDev,
      resolved: nextClient && nextDev,
    });
    if (nextClient && nextDev) {
      showToast('Mutual approval achieved — decision promoted to the Editable Project Brief.');
    } else {
      showToast(role === 'client' ? 'Client sign-off updated.' : 'Developer sign-off updated.', 'info');
    }
  };

  return (
    <WorkspaceLayout
      breadcrumb="Conflict Resolution Center"
      headerRight={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('intenttwin')}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-outline bg-surface-card text-xs font-semibold text-on-surface hover:bg-surface-subtle cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to IntentTwin
          </button>
          <button
            type="button"
            onClick={() => navigate('readiness')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-teal cursor-pointer whitespace-nowrap"
          >
            <Gauge className="w-3.5 h-3.5" />
            Review Brief Readiness
          </button>
        </div>
      }
    >
      <div className="max-w-4xl mx-auto flex flex-col gap-6 br-fade-up">
        <div>
          <div className="text-xs font-semibold text-on-surface-muted mb-1">
            {bothApproved ? (
              <span className="text-confirmed">Mutually Approved Decision</span>
            ) : (
              <span className="text-on-conflict-bg">To be confirmed · Conflict Resolution</span>
            )}
            <span className="mx-2">·</span>
            <span>{activeProject.name}</span>
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-on-surface tracking-tight">
            Conflict Resolution Center
          </h1>
        </div>

        {/* Status Banner */}
        {bothApproved ? (
          <div className="p-5 rounded-2xl bg-confirmed-bg border border-confirmed/30 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-confirmed shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display font-bold text-base text-on-confirmed-bg">
                Mutual Approval Achieved — Promoted to User-Approved Decision
              </h2>
              <p className="text-sm text-on-confirmed-bg/90 mt-1">
                Both participants approved the shared decision. The Given / When / Then acceptance criterion below is
                synced into your project brief.
              </p>
            </div>
          </div>
        ) : (
          <div className="p-5 rounded-2xl bg-conflict-bg border border-missing/25 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-on-conflict-bg shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display font-bold text-base text-on-conflict-bg">
                Conflicting Decision &amp; Scope Impact
              </h2>
              <p className="text-sm text-on-conflict-bg/90 mt-1">
                Resolve the expectation mismatch below and collect both Client and Developer approvals to promote this
                into the confirmed brief.
              </p>
            </div>
          </div>
        )}

        {/* Requirement & Scenario Prompt */}
        <div className="p-5 sm:p-6 rounded-2xl bg-surface-card border border-outline flex flex-col gap-3">
          <div>
            <div className="text-xs font-medium text-on-surface-muted mb-1">Original Requirement</div>
            <p className="text-sm text-on-surface italic">{conflictScenario.quote}</p>
          </div>
          <div className="pt-3 border-t border-outline">
            <div className="text-xs font-medium text-on-surface-muted mb-1">Scenario Question</div>
            <div className="font-display font-semibold text-base text-on-surface">
              {conflictScenario.question}
            </div>
          </div>
        </div>

        {/* Divergent Expectations */}
        <div className="grid md:grid-cols-2 gap-4">
          <div className="p-5 rounded-2xl bg-surface-card border border-outline">
            <div className="text-xs font-medium text-on-surface-muted mb-2">
              Client Expectation ({activeProject.senderName})
            </div>
            <div className="font-display font-bold text-base text-on-surface">
              {clientOpt?.label || 'Not submitted'}
            </div>
            <p className="mt-1.5 text-sm text-on-surface-muted">
              {clientOpt?.previewDesc || 'Waiting for client perspective.'}
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-surface-card border border-outline">
            <div className="text-xs font-medium text-on-surface-muted mb-2">
              Developer Expectation (Lead Developer)
            </div>
            <div className="font-display font-bold text-base text-on-surface">
              {devOpt?.label || 'Not submitted'}
            </div>
            <p className="mt-1.5 text-sm text-on-surface-muted">
              {devOpt?.previewDesc || 'Waiting for developer perspective.'}
            </p>
          </div>
        </div>

        {/* Scope Implications */}
        <div className="p-5 rounded-2xl bg-mint-tint border border-mint-accent">
          <h3 className="font-display font-bold text-sm text-on-mint-accent mb-1">
            Potential Scope Implications
          </h3>
          <p className="text-sm text-on-surface leading-relaxed">{conflictScenario.scopeImplications}</p>
        </div>

        {/* Proposed Shared Decision & Given/When/Then */}
        <div className="p-6 rounded-2xl bg-surface-card border border-outline flex flex-col gap-5">
          <div>
            <label htmlFor="shared-decision" className="block font-display font-bold text-base text-on-surface mb-1.5">
              Proposed Shared Decision
            </label>
            <textarea
              id="shared-decision"
              rows={2}
              value={proposedDecision}
              onChange={(e) => setProposedDecision(e.target.value)}
              className="w-full rounded-xl border border-outline bg-surface px-4 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary-teal"
            />
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-on-surface-muted mb-1">Given</label>
              <textarea
                rows={3}
                value={givenText}
                onChange={(e) => setGivenText(e.target.value)}
                className="w-full rounded-xl border border-outline bg-surface px-3 py-2 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary-teal"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-muted mb-1">When</label>
              <textarea
                rows={3}
                value={whenText}
                onChange={(e) => setWhenText(e.target.value)}
                className="w-full rounded-xl border border-outline bg-surface px-3 py-2 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary-teal"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-muted mb-1">Then</label>
              <textarea
                rows={3}
                value={thenText}
                onChange={(e) => setThenText(e.target.value)}
                className="w-full rounded-xl border border-outline bg-surface px-3 py-2 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary-teal"
              />
            </div>
          </div>

          {/* Mutual Sign-off Controls */}
          <div className="pt-4 border-t border-outline grid sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => toggleApproval('client')}
              className={`p-4 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                clientApproved
                  ? 'bg-confirmed-bg border-confirmed text-on-confirmed-bg'
                  : 'bg-surface border-outline hover:border-primary'
              }`}
            >
              <div>
                <div className="text-sm font-semibold">Client Approval</div>
                <div className="text-xs opacity-80">{activeProject.senderName}</div>
              </div>
              <CheckCircle2 className={`w-5 h-5 shrink-0 ${clientApproved ? 'text-confirmed' : 'text-outline-strong'}`} />
            </button>

            <button
              type="button"
              onClick={() => toggleApproval('dev')}
              className={`p-4 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                devApproved
                  ? 'bg-confirmed-bg border-confirmed text-on-confirmed-bg'
                  : 'bg-surface border-outline hover:border-primary'
              }`}
            >
              <div>
                <div className="text-sm font-semibold">Developer Approval</div>
                <div className="text-xs opacity-80">Lead Developer</div>
              </div>
              <CheckCircle2 className={`w-5 h-5 shrink-0 ${devApproved ? 'text-confirmed' : 'text-outline-strong'}`} />
            </button>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => navigate('brief')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary-teal cursor-pointer"
            >
              Open Editable Project Brief
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </WorkspaceLayout>
  );
}
