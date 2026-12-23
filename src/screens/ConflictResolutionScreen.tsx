import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Gauge,
  Save,
  ShieldAlert,
  FolderOpen,
  Volume2,
} from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { ActionButton, EmptyStateIllustration, SuccessAnimation } from '../components/MotionPrimitives';
import { useApp } from '../context/AppContext';
import { useVoice } from '../context/VoiceContext';

export function ConflictResolutionScreen() {
  const {
    activeProject,
    user,
    activeScenarioId,
    setActiveScenarioId,
    saveScenarioDecision,
    approveScenarioDecision,
    navigate,
    showToast,
  } = useApp();
  const { speakTextOnce } = useVoice();

  const scenarios = activeProject?.scenarios || [];
  const conflictScenario =
    scenarios.find((s) => s.id === activeScenarioId) ||
    scenarios.find(
      (s) => s.revealed && s.clientAnswer && s.devAnswer && s.clientAnswer !== s.devAnswer && !s.resolved
    ) ||
    scenarios[0];

  const [proposedDecision, setProposedDecision] = useState('');
  const [givenText, setGivenText] = useState('');
  const [whenText, setWhenText] = useState('');
  const [thenText, setThenText] = useState('');
  const [saving, setSaving] = useState(false);
  const [approvingRole, setApprovingRole] = useState<'client' | 'developer' | null>(null);

  useEffect(() => {
    setProposedDecision(conflictScenario?.decision?.proposedDecision || '');
    setGivenText(conflictScenario?.decision?.givenText || '');
    setWhenText(conflictScenario?.decision?.whenText || '');
    setThenText(conflictScenario?.decision?.thenText || '');
  }, [conflictScenario?.id, conflictScenario?.decision?.version]);

  if (!activeProject || !conflictScenario) {
    return (
      <WorkspaceLayout breadcrumb="Conflict Resolution Center">
        <div className="p-12 rounded-3xl bg-surface-card border border-outline text-center max-w-xl mx-auto flex flex-col items-center">
          <EmptyStateIllustration variant="checklist" />
          <span className="sr-only"><FolderOpen /></span>
          <h1 className="font-display font-bold text-xl text-on-surface mt-4">No conflicts to resolve</h1>
          <p className="mt-2 text-sm text-on-surface-muted">
            Run an IntentTwin review first to check for divergent client and developer expectations.
          </p>
          <ActionButton
            onClick={() => navigate('intenttwin')}
            className="mt-4 px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-semibold cursor-pointer"
          >
            Open IntentTwin
          </ActionButton>
        </div>
      </WorkspaceLayout>
    );
  }

  const decision = conflictScenario.decision || null;
  const currentVersion = decision?.version || 0;
  const clientApproved = Boolean(
    decision && decision.clientApprovedBy && decision.clientApprovedVersion === currentVersion
  );
  const devApproved = Boolean(
    decision && decision.devApprovedBy && decision.devApprovedVersion === currentVersion
  );
  const bothApproved = clientApproved && devApproved;

  const isClientRoleApprover = Boolean(decision && user && decision.clientApprovedBy === user.uid && decision.clientApprovedVersion === currentVersion);
  const isDevRoleApprover = Boolean(decision && user && decision.devApprovedBy === user.uid && decision.devApprovedVersion === currentVersion);

  const clientOpt = conflictScenario.options.find((o) => o.id === conflictScenario.clientAnswer);
  const devOpt = conflictScenario.options.find((o) => o.id === conflictScenario.devAnswer);

  const hasUnsavedProposalChanges =
    proposedDecision.trim() !== (decision?.proposedDecision || '') ||
    givenText.trim() !== (decision?.givenText || '') ||
    whenText.trim() !== (decision?.whenText || '') ||
    thenText.trim() !== (decision?.thenText || '');

  const handleSaveProposal = async () => {
    if (!proposedDecision.trim()) {
      showToast('Enter a proposed shared decision before saving.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveScenarioDecision(conflictScenario.id, {
        proposedDecision: proposedDecision.trim(),
        givenText: givenText.trim(),
        whenText: whenText.trim(),
        thenText: thenText.trim(),
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save decision proposal.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async (role: 'client' | 'developer') => {
    if (!decision) {
      showToast('Save a proposed resolution first before recording approvals.', 'error');
      return;
    }
    if (role === 'client' && isDevRoleApprover) {
      showToast('A different stakeholder account must approve the Client role.', 'error');
      return;
    }
    if (role === 'developer' && isClientRoleApprover) {
      showToast('A different stakeholder account must approve the Developer role.', 'error');
      return;
    }
    setApprovingRole(role);
    try {
      await approveScenarioDecision(conflictScenario.id, role);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to record approval.', 'error');
    } finally {
      setApprovingRole(null);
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
            Readiness
          </button>
        </div>
      }
    >
      <div className="max-w-4xl mx-auto flex flex-col gap-6 br-fade-up">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-on-surface-muted mb-1">
              {bothApproved ? (
                <span className="text-confirmed">Mutually Approved Decision</span>
              ) : (
                <span className="text-on-conflict-bg">Pending Dual Sign-off · Conflict Resolution</span>
              )}
              <span className="mx-2">·</span>
              <span>{activeProject.name}</span>
              {currentVersion > 0 && <span className="ml-2 font-mono text-primary">v{currentVersion}</span>}
            </div>
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-on-surface tracking-tight">
              Conflict Resolution Center
            </h1>
          </div>

          {scenarios.length > 1 && (
            <select
              aria-label="Select scenario"
              value={conflictScenario.id}
              onChange={(e) => setActiveScenarioId(e.target.value)}
              className="rounded-xl border border-outline bg-surface-card px-3 py-2 text-xs font-semibold text-navy"
            >
              {scenarios.map((s, i) => (
                <option key={s.id} value={s.id}>
                  {i + 1}. {s.category}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Status Banner */}
        {bothApproved ? (
          <div className="p-5 rounded-2xl bg-confirmed-bg border border-confirmed/30 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-confirmed shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display font-bold text-base text-on-confirmed-bg">
                  Mutual Approval Achieved (v{currentVersion})
                </h2>
                <SuccessAnimation visible label="Approved" />
              </div>
              <p className="text-sm text-on-confirmed-bg/90">
                Separate Client and Developer accounts approved this exact version of the decision. Modifying the
                proposal will increment the version and require re-approval.
              </p>
            </div>
          </div>
        ) : (
          <div className="p-5 rounded-2xl bg-conflict-bg border border-missing/25 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-on-conflict-bg shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display font-bold text-base text-on-conflict-bg">
                Separate Stakeholder Approvals Required
              </h2>
              <p className="text-sm text-on-conflict-bg/90 mt-1">
                Save a shared resolution below. Two different authenticated accounts must approve the Client and
                Developer roles independently.
              </p>
            </div>
          </div>
        )}

        {/* Requirement & Scenario Prompt */}
        <div className="p-5 sm:p-6 rounded-2xl bg-surface-card border border-outline flex flex-col gap-3">
          {conflictScenario.quote && (
            <div>
              <div className="text-xs font-medium text-on-surface-muted mb-1">Original Requirement Quote</div>
              <p className="text-sm text-on-surface italic">“{conflictScenario.quote}”</p>
            </div>
          )}
          <div className={conflictScenario.quote ? 'pt-3 border-t border-outline' : ''}>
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
              Client Expectation
            </div>
            <div className="font-display font-bold text-base text-on-surface">
              {conflictScenario.revealed
                ? clientOpt?.label || 'Not submitted'
                : conflictScenario.clientSubmitted
                  ? 'Submitted (sealed until both respond)'
                  : 'Awaiting response'}
            </div>
            {conflictScenario.revealed && clientOpt?.previewDesc && (
              <p className="mt-1.5 text-sm text-on-surface-muted">{clientOpt.previewDesc}</p>
            )}
          </div>

          <div className="p-5 rounded-2xl bg-surface-card border border-outline">
            <div className="text-xs font-medium text-on-surface-muted mb-2">
              Developer Expectation
            </div>
            <div className="font-display font-bold text-base text-on-surface">
              {conflictScenario.revealed
                ? devOpt?.label || 'Not submitted'
                : conflictScenario.devSubmitted
                  ? 'Submitted (sealed until both respond)'
                  : 'Awaiting response'}
            </div>
            {conflictScenario.revealed && devOpt?.previewDesc && (
              <p className="mt-1.5 text-sm text-on-surface-muted">{devOpt.previewDesc}</p>
            )}
          </div>
        </div>

        {conflictScenario.scopeImplications && (
          <div className="p-5 rounded-2xl bg-mint-tint border border-mint-accent">
            <h3 className="font-display font-bold text-sm text-on-mint-accent mb-1">
              Scope Implications
            </h3>
            <p className="text-sm text-on-surface leading-relaxed">{conflictScenario.scopeImplications}</p>
          </div>
        )}

        {/* Proposed Shared Decision & Given/When/Then */}
        <div className="p-6 rounded-2xl bg-surface-card border border-outline flex flex-col gap-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label htmlFor="shared-decision" className="font-display font-bold text-base text-on-surface">
                Proposed Shared Decision
              </label>
              <button
                type="button"
                disabled={!proposedDecision.trim()}
                onClick={() => {
                  const spoken = [
                    `Proposed shared decision for ${conflictScenario.category}: ${proposedDecision.trim()}.`,
                    givenText.trim() ? `Given ${givenText.trim()}.` : '',
                    whenText.trim() ? `When ${whenText.trim()}.` : '',
                    thenText.trim() ? `Then ${thenText.trim()}.` : '',
                  ]
                    .filter(Boolean)
                    .join(' ');
                  void speakTextOnce(spoken, 'narration');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-mint-soft border border-mint-accent text-xs font-semibold text-on-mint-accent hover:bg-primary hover:text-white disabled:opacity-40 cursor-pointer transition-colors"
              >
                <Volume2 className="w-3.5 h-3.5" /> Read Proposed Resolution
              </button>
            </div>
            <textarea
              id="shared-decision"
              rows={3}
              value={proposedDecision}
              onChange={(e) => setProposedDecision(e.target.value)}
              placeholder="Write the agreed rule both sides will follow..."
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
                placeholder="Initial context or precondition..."
                className="w-full rounded-xl border border-outline bg-surface px-3 py-2 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary-teal"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-muted mb-1">When</label>
              <textarea
                rows={3}
                value={whenText}
                onChange={(e) => setWhenText(e.target.value)}
                placeholder="Action or event..."
                className="w-full rounded-xl border border-outline bg-surface px-3 py-2 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary-teal"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-muted mb-1">Then</label>
              <textarea
                rows={3}
                value={thenText}
                onChange={(e) => setThenText(e.target.value)}
                placeholder="Expected outcome..."
                className="w-full rounded-xl border border-outline bg-surface px-3 py-2 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary-teal"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-on-surface-muted">
              {currentVersion > 0
                ? 'Saving an edited proposal bumps the version and clears prior approvals.'
                : 'Save the proposal first to enable stakeholder approvals.'}
            </span>
            <button
              type="button"
              disabled={saving || !proposedDecision.trim()}
              onClick={() => void handleSaveProposal()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy text-white text-xs font-semibold hover:bg-primary disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : currentVersion > 0 ? 'Save New Version' : 'Save Proposal'}
            </button>
          </div>

          {/* Separate Role Approvals */}
          <div className="pt-4 border-t border-outline flex flex-col gap-3">
            {(isClientRoleApprover || isDevRoleApprover) && (
              <div className="p-3 rounded-xl bg-surface text-xs text-on-surface-muted flex items-center gap-2 border border-outline">
                <ShieldAlert className="w-4 h-4 text-primary shrink-0" />
                <span>
                  Your account approved the <strong>{isClientRoleApprover ? 'Client' : 'Developer'}</strong> role. A
                  separate stakeholder account is required to approve the other role.
                </span>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={!decision || hasUnsavedProposalChanges || clientApproved || isDevRoleApprover || approvingRole !== null}
                onClick={() => void handleApprove('client')}
                className={`p-4 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                  clientApproved
                    ? 'bg-confirmed-bg border-confirmed text-on-confirmed-bg'
                    : 'bg-surface border-outline hover:border-primary'
                }`}
              >
                <div>
                  <div className="text-sm font-semibold">
                    {approvingRole === 'client' ? 'Recording...' : clientApproved ? 'Client Approved' : 'Approve as Client'}
                  </div>
                  <div className="text-xs opacity-80">
                    {clientApproved ? `Approved v${currentVersion}` : isDevRoleApprover ? 'Requires different account' : 'Record client sign-off'}
                  </div>
                </div>
                <CheckCircle2 className={`w-5 h-5 shrink-0 ${clientApproved ? 'text-confirmed' : 'text-outline-strong'}`} />
              </button>

              <button
                type="button"
                disabled={!decision || hasUnsavedProposalChanges || devApproved || isClientRoleApprover || approvingRole !== null}
                onClick={() => void handleApprove('developer')}
                className={`p-4 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                  devApproved
                    ? 'bg-confirmed-bg border-confirmed text-on-confirmed-bg'
                    : 'bg-surface border-outline hover:border-primary'
                }`}
              >
                <div>
                  <div className="text-sm font-semibold">
                    {approvingRole === 'developer' ? 'Recording...' : devApproved ? 'Developer Approved' : 'Approve as Developer'}
                  </div>
                  <div className="text-xs opacity-80">
                    {devApproved ? `Approved v${currentVersion}` : isClientRoleApprover ? 'Requires different account' : 'Record developer sign-off'}
                  </div>
                </div>
                <CheckCircle2 className={`w-5 h-5 shrink-0 ${devApproved ? 'text-confirmed' : 'text-outline-strong'}`} />
              </button>
            </div>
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
