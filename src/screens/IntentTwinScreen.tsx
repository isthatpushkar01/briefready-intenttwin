import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Lock,
  Eye,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Scale,
  FileText,
  Plus,
  UserPlus,
  Link2,
  Copy,
  Trash2,
  X,
  FolderOpen,
  FilePlus2,
  Loader2,
  Volume2,
  FlaskConical,
  RotateCcw,
} from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { ActionButton, EASE_OUT_EXPO, EmptyStateIllustration } from '../components/MotionPrimitives';
import { InlineVoiceInput } from '../components/InlineVoiceInput';
import { useApp } from '../context/AppContext';
import { copyTextToClipboard } from '../lib/clipboard';
import { useVoice } from '../context/VoiceContext';
import type { InvitationRecord } from '../types';

export function IntentTwinScreen() {
  const {
    activeProject,
    user,
    activeScenarioId,
    setActiveScenarioId,
    createScenario,
    submitScenarioResponse,
    loadProjectInvitations,
    createProjectInvite,
    revokeProjectInvite,
    navigate,
    showToast,
  } = useApp();
  const { speakTextOnce, openClara } = useVoice();

  const scenarios = activeProject?.scenarios || [];
  const isOwner = Boolean(activeProject && user && user.uid === activeProject.ownerId);

  const myMemberRole = useMemo(() => {
    if (!activeProject || !user) return null;
    if (user.uid === activeProject.ownerId) return 'owner';
    return activeProject.members.find((m) => m.uid === user.uid)?.role || null;
  }, [activeProject, user]);

  // Owner can submit as Developer (or Client only if not already claimed by another user)
  const allowedRole: 'client' | 'developer' | null = useMemo(() => {
    if (myMemberRole === 'client') return 'client';
    if (myMemberRole === 'developer') return 'developer';
    if (myMemberRole === 'owner') return 'developer';
    return null;
  }, [myMemberRole]);

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [noteDraft, setNoteDraft] = useState('');
  const [submittingOpt, setSubmittingOpt] = useState<string | null>(null);

  // Create Scenario Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [scCategory, setScCategory] = useState('');
  const [scQuote, setScQuote] = useState('');
  const [scQuestion, setScQuestion] = useState('');
  const [scImplications, setScImplications] = useState('');
  const [opt1, setOpt1] = useState('');
  const [opt2, setOpt2] = useState('');
  const [opt3, setOpt3] = useState('Other / Need to discuss');
  const [creatingSc, setCreatingSc] = useState(false);

  // Invitations Panel
  const [showInvitePanel, setShowInvitePanel] = useState(false);
  const [invitations, setInvitations] = useState<InvitationRecord[]>([]);
  const [loadingInvites, setLoadingInvites] = useState(false);
  const [inviteRole, setInviteRole] = useState<'client' | 'developer'>('client');
  const [inviteEmail, setInviteEmail] = useState('');
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [inviteLoadError, setInviteLoadError] = useState(false);
  const [manualLink, setManualLink] = useState('');
  const [inviteRetry, setInviteRetry] = useState(0);
  const inviteContext = useRef(0);

  // Clearly labelled single-user Guided Judge Role Simulation (local only — never writes fake stakeholder submissions)
  const [simulationMode, setSimulationMode] = useState(false);
  const [simClientChoice, setSimClientChoice] = useState<string | null>(null);
  const [simDevChoice, setSimDevChoice] = useState<string | null>(null);
  const [simResolved, setSimResolved] = useState(false);

  useEffect(() => {
    if (!activeProject) return;
    const idx = activeScenarioId
      ? Math.max(0, activeProject.scenarios.findIndex((s) => s.id === activeScenarioId))
      : 0;
    setSelectedIdx(idx);
  }, [activeProject?.id, activeScenarioId]);

  useEffect(() => {
    const context = ++inviteContext.current;
    setManualLink('');
    setInvitations([]);
    setInviteLoadError(false);
    if (!showInvitePanel || !activeProject || !isOwner) return;
    setLoadingInvites(true);
    loadProjectInvitations(activeProject.id)
      .then((list) => {
        if (context === inviteContext.current) setInvitations(list);
      })
      .catch(() => {
        if (context === inviteContext.current) setInviteLoadError(true);
      })
      .finally(() => {
        if (context === inviteContext.current) setLoadingInvites(false);
      });
    return () => { inviteContext.current++; };
  }, [showInvitePanel, activeProject?.id, isOwner, loadProjectInvitations, inviteRetry]);

  const summary = useMemo(() => {
    let matching = 0;
    let conflicts = 0;
    let awaiting = 0;
    for (const s of scenarios) {
      if (s.revealed && s.clientAnswer && s.devAnswer) {
        if (s.clientAnswer === s.devAnswer || s.resolved) matching += 1;
        else conflicts += 1;
      } else {
        awaiting += 1;
      }
    }
    return { matching, conflicts, awaiting };
  }, [scenarios]);

  if (!activeProject) {
    return (
      <WorkspaceLayout breadcrumb="IntentTwin">
        <div className="p-12 rounded-3xl bg-surface-card border border-outline text-center max-w-xl mx-auto flex flex-col items-center">
          <EmptyStateIllustration variant="document" />
          <span className="sr-only"><FolderOpen /></span>
          <h1 className="font-display font-bold text-xl text-navy mt-4">No project selected</h1>
          <p className="mt-1.5 text-sm text-on-surface-muted">
            Select or create a project to invite stakeholders and run optional IntentTwin blind reviews.
          </p>
          <ActionButton
            onClick={() => navigate('analyzer')}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4" />
            Create Your First Project
          </ActionButton>
        </div>
      </WorkspaceLayout>
    );
  }

  const scenario = scenarios[selectedIdx] || scenarios[0];

  const handleCreateScenario = async () => {
    if (!scQuestion.trim() || !opt1.trim() || !opt2.trim() || creatingSc) {
      showToast('Enter a scenario question and at least two options.', 'error');
      return;
    }
    setCreatingSc(true);
    try {
      await createScenario({
        category: scCategory.trim() || 'Scope · Alignment',
        quote: scQuote.trim(),
        question: scQuestion.trim(),
        scopeImplications: scImplications.trim() || 'Alignment clarifies implementation expectations before build.',
        options: [
          { id: 'opt-1', label: opt1.trim(), previewTitle: opt1.trim(), previewBadge: 'Option A', previewDesc: opt1.trim() },
          { id: 'opt-2', label: opt2.trim(), previewTitle: opt2.trim(), previewBadge: 'Option B', previewDesc: opt2.trim() },
          {
            id: 'opt-3',
            label: opt3.trim() || 'Other / Need to discuss',
            previewTitle: 'Discuss',
            previewBadge: 'Option C',
            previewDesc: 'Requires a brief discussion before committing to scope.',
          },
        ],
      });
      setScCategory('');
      setScQuote('');
      setScQuestion('');
      setScImplications('');
      setOpt1('');
      setOpt2('');
      setShowCreateModal(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to create scenario.', 'error');
    } finally {
      setCreatingSc(false);
    }
  };

  const handleCreateInvite = async () => {
    if (!activeProject || creatingInvite || loadingInvites || inviteLoadError) return;
    const context = inviteContext.current;
    setCreatingInvite(true);
    try {
      const inv = await createProjectInvite(activeProject.id, inviteRole, inviteEmail.trim());
      if (context !== inviteContext.current) return;
      setInvitations((prev) => [inv, ...prev.filter(item => item.token !== inv.token)]);
      setInviteEmail('');
      const url = `${window.location.origin}${window.location.pathname}#/invite?token=${inv.token}`;
      const copied = await copyTextToClipboard(url);
      if (context !== inviteContext.current) return;
      setManualLink(copied ? '' : url);
      showToast(
        copied
          ? `Expiring ${inviteRole} invite link created and copied.`
          : `Expiring ${inviteRole} invite link created. Use Copy to share it.`,
        copied ? 'success' : 'info'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to create invite.', 'error');
    } finally {
      setCreatingInvite(false);
    }
  };

  const handleCopyInvite = async (token: string) => {
    const url = `${window.location.origin}${window.location.pathname}#/invite?token=${token}`;
    const context = inviteContext.current;
    const ok = await copyTextToClipboard(url);
    if (context !== inviteContext.current) return;
    setManualLink(ok ? '' : url);
    showToast(
      ok ? 'Invite link copied to clipboard.' : 'Unable to copy invite link. Copy it from the field manually.',
      ok ? 'success' : 'error'
    );
  };

  const handleRevokeInvite = async (token: string) => {
    try {
      await revokeProjectInvite(token);
      setManualLink('');
      setInvitations((prev) => prev.map((i) => (i.token === token ? { ...i, status: 'revoked' } : i)));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to revoke invite.', 'error');
    }
  };

  const handleSubmitResponse = async (optionId: string) => {
    if (!scenario || !allowedRole || submittingOpt) return;
    setSubmittingOpt(optionId);
    try {
      await submitScenarioResponse(scenario.id, allowedRole, optionId, noteDraft.trim());
      setNoteDraft('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to submit response.', 'error');
    } finally {
      setSubmittingOpt(null);
    }
  };

  const clientOpt = scenario?.options.find((o) => o.id === scenario.clientAnswer);
  const devOpt = scenario?.options.find((o) => o.id === scenario.devAnswer);
  const isConflict =
    Boolean(scenario?.revealed && scenario.clientAnswer && scenario.devAnswer && scenario.clientAnswer !== scenario.devAnswer) &&
    !scenario?.resolved;
  const isAligned =
    Boolean(scenario?.resolved) ||
    Boolean(scenario?.revealed && scenario.clientAnswer && scenario.devAnswer && scenario.clientAnswer === scenario.devAnswer);

  return (
    <WorkspaceLayout
      breadcrumb="IntentTwin Alignment"
      headerRight={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSimulationMode((v) => !v);
              setSimClientChoice(null);
              setSimDevChoice(null);
              setSimResolved(false);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              simulationMode
                ? 'border-sky-accent bg-sky-soft text-navy'
                : 'border-outline bg-surface-card text-navy hover:border-primary/40'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5 text-primary" />
            {simulationMode ? 'Exit Simulation' : 'Judge Simulation'}
          </button>
          {isOwner && (
            <button
              type="button"
              onClick={() => setShowInvitePanel((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-primary/40 bg-mint-soft text-xs font-semibold text-on-mint-accent hover:bg-primary hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Invite Stakeholder
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('brief')}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-outline bg-surface-card text-xs font-semibold text-navy hover:bg-surface-subtle cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            Brief
          </button>
          {scenario && (
            <ActionButton
              onClick={() => {
                setActiveScenarioId(scenario.id);
                navigate('conflicts');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-navy text-white text-xs font-semibold hover:bg-primary whitespace-nowrap"
            >
              <Scale className="w-3.5 h-3.5" />
              Conflicts
            </ActionButton>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        {/* Header & Tally */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-display font-bold text-primary mb-1">
              Optional Blind Stakeholder Review · Authenticated &amp; Sealed
            </div>
            <h1 className="font-display font-extrabold text-[clamp(1.7rem,3.2vw,2.2rem)] text-navy tracking-tight">
              IntentTwin Workspace
            </h1>
            <p className="mt-1 text-sm text-on-surface-muted">{activeProject.name}</p>
          </div>

          <div className="flex items-center gap-5 px-5 py-3.5 rounded-2xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] shrink-0 tabular-nums">
            <div>
              <div className="text-[11px] text-confirmed font-semibold">Aligned</div>
              <div className="font-display font-extrabold text-xl text-navy">{summary.matching}</div>
            </div>
            <div className="w-px h-8 bg-outline" />
            <div>
              <div className="text-[11px] text-unclear font-semibold">Conflicts</div>
              <div className="font-display font-extrabold text-xl text-navy">{summary.conflicts}</div>
            </div>
            <div className="w-px h-8 bg-outline" />
            <div>
              <div className="text-[11px] text-on-surface-muted font-semibold">Awaiting</div>
              <div className="font-display font-extrabold text-xl text-navy">{summary.awaiting}</div>
            </div>
          </div>
        </div>

        {/* Invite Stakeholder Panel (Owner Only) */}
        {showInvitePanel && isOwner && (
          <div className="p-6 rounded-3xl bg-surface-card border border-primary/35 shadow-[var(--shadow-soft)] flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display font-bold text-base text-navy">Invite a Stakeholder</h2>
                <p className="text-xs text-on-surface-muted">
                  Create an expiring, revocable invite link. Stakeholders sign in to submit their own sealed response.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowInvitePanel(false)}
                className="p-1.5 rounded-lg hover:bg-surface-subtle cursor-pointer"
                aria-label="Close invite panel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid sm:grid-cols-12 gap-3">
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as 'client' | 'developer')}
                className="sm:col-span-3 rounded-xl border border-outline bg-surface px-3 py-2 text-xs font-semibold text-navy"
              >
                <option value="client">Client Role</option>
                <option value="developer">Developer Role</option>
              </select>
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="Optional: restrict to specific email"
                className="sm:col-span-6 rounded-xl border border-outline bg-surface px-3.5 py-2 text-xs text-navy"
              />
              <button
                type="button"
                disabled={creatingInvite || loadingInvites || inviteLoadError}
                onClick={() => void handleCreateInvite()}
                className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-dark cursor-pointer disabled:opacity-60"
              >
                <Link2 className="w-3.5 h-3.5" />
                {creatingInvite ? 'Creating...' : 'Create Invite Link'}
              </button>
            </div>

            {manualLink && (
              <label className="text-xs text-on-surface-muted">
                Copy this private invitation link and share it only with the intended stakeholder.
                <input aria-label="Private invitation link" readOnly value={manualLink}
                  onFocus={e => e.currentTarget.select()}
                  className="mt-1 w-full rounded-lg border border-outline bg-surface p-2 text-navy" />
              </label>
            )}
            {inviteLoadError ? (
              <div role="alert" className="text-sm text-on-missing-bg">
                Could not load invitations.{' '}
                <button type="button" className="underline" onClick={() => setInviteRetry(n => n + 1)}>
                  Retry
                </button>
              </div>
            ) : loadingInvites ? (
              <div className="text-xs text-on-surface-muted flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading invitations...
              </div>
            ) : invitations.length === 0 ? (
              <p className="text-xs text-on-surface-muted">No invitation links created for this project yet.</p>
            ) : (
              <div className="flex flex-col divide-y divide-outline">
                {invitations.map((inv) => {
                  const expired = inv.expiresAt < Date.now();
                  return (
                    <div key={inv.token} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-navy capitalize">
                          {inv.role} Invite {inv.invitedEmail ? `· ${inv.invitedEmail}` : '· Any signed-in email'}
                        </div>
                        <div className="text-[11px] text-on-surface-muted">
                          Status: <strong className="capitalize">{expired && inv.status === 'active' ? 'expired' : inv.status}</strong> · Expires{' '}
                          {new Date(inv.expiresAt).toLocaleDateString()}
                        </div>
                      </div>
                      {inv.status === 'active' && !expired && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleCopyInvite(inv.token)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-outline bg-surface font-semibold text-navy hover:bg-surface-subtle cursor-pointer"
                          >
                            <Copy className="w-3 h-3" /> Copy Link
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleRevokeInvite(inv.token)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-missing-bg text-on-missing-bg font-semibold hover:opacity-80 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" /> Revoke
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Create Scenario Form */}
        {showCreateModal && isOwner && (
          <div className="p-6 rounded-3xl bg-surface-card border border-primary/35 shadow-md flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-navy">Create Alignment Scenario</h2>
              <button type="button" onClick={() => setShowCreateModal(false)} className="p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Category (e.g., Auth · Access)"
                value={scCategory}
                onChange={(e) => setScCategory(e.target.value)}
                className="rounded-xl border border-outline bg-surface px-3.5 py-2 text-xs text-navy"
              />
              <input
                type="text"
                placeholder="Optional verbatim quote from request"
                value={scQuote}
                onChange={(e) => setScQuote(e.target.value)}
                className="rounded-xl border border-outline bg-surface px-3.5 py-2 text-xs text-navy"
              />
            </div>
            <input
              type="text"
              placeholder="Scenario question to align on..."
              value={scQuestion}
              onChange={(e) => setScQuestion(e.target.value)}
              className="rounded-xl border border-outline bg-surface px-3.5 py-2 text-sm text-navy"
            />
            <div className="grid sm:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="Option 1"
                value={opt1}
                onChange={(e) => setOpt1(e.target.value)}
                className="rounded-xl border border-outline bg-surface px-3 py-2 text-xs text-navy"
              />
              <input
                type="text"
                placeholder="Option 2"
                value={opt2}
                onChange={(e) => setOpt2(e.target.value)}
                className="rounded-xl border border-outline bg-surface px-3 py-2 text-xs text-navy"
              />
              <input
                type="text"
                placeholder="Option 3"
                value={opt3}
                onChange={(e) => setOpt3(e.target.value)}
                className="rounded-xl border border-outline bg-surface px-3 py-2 text-xs text-navy"
              />
            </div>
            <input
              type="text"
              placeholder="Scope implications if mismatched..."
              value={scImplications}
              onChange={(e) => setScImplications(e.target.value)}
              className="rounded-xl border border-outline bg-surface px-3.5 py-2 text-xs text-navy"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-3 py-1.5 text-xs text-on-surface-muted cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={creatingSc}
                onClick={() => void handleCreateScenario()}
                className="px-4 py-1.5 rounded-xl bg-navy text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {creatingSc ? 'Creating...' : 'Create Scenario'}
              </button>
            </div>
          </div>
        )}

        {/* Scenario Pills + New Scenario button */}
        <div className="flex flex-wrap items-center gap-2">
          {scenarios.map((s, idx) => {
            const active = idx === selectedIdx;
            const sConflict = s.revealed && s.clientAnswer && s.devAnswer && s.clientAnswer !== s.devAnswer && !s.resolved;
            const sMatch = s.revealed && (s.resolved || (s.clientAnswer && s.clientAnswer === s.devAnswer));
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setSelectedIdx(idx);
                  setActiveScenarioId(s.id);
                }}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  active
                    ? 'bg-navy text-white border-navy shadow-xs'
                    : 'bg-surface-card border-outline text-navy hover:border-primary/40'
                }`}
              >
                <span>
                  {idx + 1}. {s.category.split('·').pop()?.trim() || `Scenario ${idx + 1}`}
                </span>
                {sConflict && <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />}
                {sMatch && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
              </button>
            );
          })}

          {isOwner && (
            <button
              type="button"
              onClick={() => setShowCreateModal((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-dashed border-primary/50 text-xs font-semibold text-primary hover:bg-mint-soft cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Scenario
            </button>
          )}
        </div>

        {!scenario ? (
          <div className="p-10 rounded-3xl bg-surface-card border border-outline text-center shadow-[var(--shadow-soft)]">
            <h2 className="font-display font-bold text-xl text-navy">No IntentTwin scenarios yet</h2>
            <p className="mt-2 text-sm text-on-surface-muted max-w-md mx-auto">
              IntentTwin is optional. Create a scenario above to compare independent client and developer answers before kickoff.
            </p>
          </div>
        ) : (
          <>
            {/* Scenario Prompt Banner */}
            <div className="p-6 rounded-3xl bg-surface-card border border-outline shadow-[var(--shadow-soft)]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-muted mb-2">
                <span>Requirement Under Review · {scenario.category}</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      void speakTextOnce(
                        `Scenario: ${scenario.question}. ${scenario.quote ? `Original quote: ${scenario.quote}` : ''}`
                      )
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    Listen to Scenario
                  </button>
                  <span className="font-semibold text-navy">
                    Your Role:{' '}
                    <span className="capitalize text-primary">
                      {allowedRole || 'Viewer'}
                    </span>
                  </span>
                </div>
              </div>
              {scenario.quote && <p className="text-sm text-on-surface-muted italic mb-3">“{scenario.quote}”</p>}
              <h2 className="font-display font-bold text-lg sm:text-xl text-navy">{scenario.question}</h2>
            </div>

            {simulationMode && (
              <div className="p-6 rounded-3xl bg-sky-soft/45 border-2 border-sky-accent/50 shadow-[var(--shadow-soft)] flex flex-col gap-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-primary mb-1">
                      <FlaskConical className="w-3.5 h-3.5" />
                      Simulated Judge Demo — not independent stakeholder submissions
                    </div>
                    <h3 className="font-display font-bold text-base text-navy">
                      Guided Dual-Role Walkthrough (Local Preview)
                    </h3>
                    <p className="text-xs text-on-surface-muted mt-0.5">
                      Pick a Client expectation and a Developer expectation below to preview IntentTwin conflict detection without bypassing sealed Firestore rules.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSimClientChoice(null);
                      setSimDevChoice(null);
                      setSimResolved(false);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-outline bg-surface-card text-xs font-semibold text-navy hover:bg-surface-subtle cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Preview
                  </button>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-surface-card border border-outline flex flex-col gap-2">
                    <div className="text-xs font-bold text-primary">Step 1 · Simulated Client Choice</div>
                    {scenario.options.map((opt) => (
                      <button
                        key={`sim-c-${opt.id}`}
                        type="button"
                        onClick={() => {
                          setSimClientChoice(opt.id);
                          setSimResolved(false);
                        }}
                        className={`p-3 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                          simClientChoice === opt.id
                            ? 'bg-mint-soft border-primary font-semibold text-navy'
                            : 'bg-surface border-outline hover:border-primary/40 text-on-surface'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="p-4 rounded-2xl bg-surface-card border border-outline flex flex-col gap-2">
                    <div className="text-xs font-bold text-information">Step 2 · Simulated Developer Choice</div>
                    {scenario.options.map((opt) => (
                      <button
                        key={`sim-d-${opt.id}`}
                        type="button"
                        onClick={() => {
                          setSimDevChoice(opt.id);
                          setSimResolved(false);
                        }}
                        className={`p-3 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                          simDevChoice === opt.id
                            ? 'bg-sky-soft border-information font-semibold text-navy'
                            : 'bg-surface border-outline hover:border-information/40 text-on-surface'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {simClientChoice && simDevChoice && (
                  <div
                    className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
                      simResolved || simClientChoice === simDevChoice
                        ? 'bg-confirmed-bg/60 border-confirmed/40'
                        : 'bg-unclear-bg/60 border-unclear/40'
                    }`}
                  >
                    <div className="text-xs text-navy">
                      {simResolved ? (
                        <strong className="text-confirmed">Simulated Conflict Marked Resolved</strong>
                      ) : simClientChoice === simDevChoice ? (
                        <strong className="text-confirmed">Simulated Perspectives Aligned</strong>
                      ) : (
                        <strong className="text-unclear">
                          Simulated Conflict Detected — Client and Developer selected different scope options.
                        </strong>
                      )}
                      <div className="text-[11px] text-on-surface-muted mt-0.5">
                        Scope implication: {scenario.scopeImplications}
                      </div>
                    </div>
                    {simClientChoice !== simDevChoice && !simResolved && (
                      <button
                        type="button"
                        onClick={() => setSimResolved(true)}
                        className="px-3.5 py-1.5 rounded-xl bg-navy text-white text-xs font-semibold hover:bg-primary cursor-pointer"
                      >
                        Preview Resolution
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {simulationMode ? null : scenario.revealed ? (
              /* Revealed Comparison Stage */
              <div className="flex flex-col gap-5">
                <div className="grid md:grid-cols-12 gap-4 items-center">
                  <motion.div
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
                    className={`md:col-span-5 p-6 rounded-3xl bg-surface-card border-2 shadow-[var(--shadow-soft)] ${
                      isConflict ? 'border-unclear' : isAligned ? 'border-confirmed' : 'border-primary/40'
                    }`}
                  >
                    <div className="text-xs font-bold text-primary mb-2">Client Perspective</div>
                    <div className="font-display font-bold text-lg text-navy">
                      {clientOpt ? clientOpt.label : 'Awaiting response'}
                    </div>
                    {clientOpt && (
                      <p className="mt-2 text-xs text-on-surface-muted leading-relaxed">{clientOpt.previewDesc}</p>
                    )}
                  </motion.div>

                  <div className="md:col-span-2 flex flex-col items-center justify-center gap-2 py-2">
                    <svg width="100%" height="14" viewBox="0 0 120 14" fill="none" aria-hidden="true">
                      <motion.path
                        d="M4 7 H116"
                        stroke={isConflict ? '#D97706' : isAligned ? '#16A34A' : '#0D9488'}
                        strokeWidth="3"
                        strokeLinecap="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
                        className={isConflict || !isAligned ? 'br-flow-dash' : undefined}
                      />
                    </svg>
                    <motion.div
                      initial={{ scale: 0.72, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.34, delay: 0.18, ease: EASE_OUT_EXPO }}
                      className={`w-12 h-12 rounded-full flex items-center justify-center shadow-md ${
                        isConflict
                          ? 'bg-unclear text-white ring-4 ring-unclear/20'
                          : isAligned
                            ? 'bg-confirmed text-white ring-4 ring-confirmed/20'
                            : 'bg-surface-subtle text-navy ring-4 ring-outline/60'
                      }`}
                    >
                      {isConflict ? <AlertTriangle className="w-5 h-5" /> : isAligned ? <CheckCircle2 className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </motion.div>
                    <span className={`text-[11px] font-bold ${isConflict ? 'text-unclear' : isAligned ? 'text-confirmed' : 'text-on-surface-muted'}`}>
                      {isConflict ? 'Conflict Detected' : isAligned ? 'Aligned' : 'Awaiting'}
                    </span>
                  </div>

                  <motion.div
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
                    className={`md:col-span-5 p-6 rounded-3xl bg-surface-card border-2 shadow-[var(--shadow-soft)] ${
                      isConflict ? 'border-unclear' : isAligned ? 'border-confirmed' : 'border-information/40'
                    }`}
                  >
                    <div className="text-xs font-bold text-information mb-2">Developer Perspective</div>
                    <div className="font-display font-bold text-lg text-navy">
                      {devOpt ? devOpt.label : 'Awaiting response'}
                    </div>
                    {devOpt && (
                      <p className="mt-2 text-xs text-on-surface-muted leading-relaxed">{devOpt.previewDesc}</p>
                    )}
                  </motion.div>
                </div>

                {isConflict && (
                  <div className="p-5 rounded-2xl bg-unclear-bg/60 border border-unclear/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="font-display font-bold text-base text-navy">Expectation mismatch detected</h3>
                      <p className="text-xs sm:text-sm text-on-unclear-bg mt-0.5">
                        Open Conflict Resolution to propose a shared decision and collect separate role approvals.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          openClara({
                            mode: 'intenttwin',
                            autoPrompt: `Please neutrally explain the expectation mismatch on "${scenario.question}". Client chose "${clientOpt?.label || 'unknown'}". Developer chose "${devOpt?.label || 'unknown'}". Scope implication: ${scenario.scopeImplications}. Do not approve anything on behalf of either stakeholder.`,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-primary/40 bg-surface-card text-primary text-xs font-semibold hover:bg-mint-soft whitespace-nowrap cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        Listen to Conflict Explanation
                      </button>
                      <ActionButton
                        onClick={() => {
                          setActiveScenarioId(scenario.id);
                          navigate('conflicts');
                        }}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-white text-sm font-semibold whitespace-nowrap shrink-0"
                      >
                        Resolve Conflict
                        <ArrowRight className="w-4 h-4" />
                      </ActionButton>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Blind Response Stage */
              <div className="grid lg:grid-cols-12 gap-5 items-stretch">
                <div className="lg:col-span-7 p-6 rounded-3xl bg-surface-card border-2 border-primary/35 shadow-[var(--shadow-soft)] flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-primary capitalize mb-0.5">
                        {allowedRole ? `${allowedRole} Perspective` : 'Read-Only Access'}
                      </div>
                      <h3 className="font-display font-bold text-lg text-navy">
                        {allowedRole === 'client' ? 'Submit your expectation' : 'Submit your technical expectation'}
                      </h3>
                    </div>
                    <span className="text-xs font-semibold text-on-surface-muted">
                      {(allowedRole === 'client' ? scenario.clientSubmitted : scenario.devSubmitted)
                        ? 'Submitted & sealed'
                        : 'Select one'}
                    </span>
                  </div>

                  <div className="flex flex-col gap-3">
                    {scenario.options.map((opt) => {
                      const myAnswer = allowedRole === 'client' ? scenario.clientAnswer : scenario.devAnswer;
                      const selected = myAnswer === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={!allowedRole || submittingOpt !== null}
                          onClick={() => void handleSubmitResponse(opt.id)}
                          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer disabled:opacity-60 ${
                            selected
                              ? 'bg-mint-soft border-primary ring-2 ring-primary/20'
                              : 'bg-surface border-outline hover:border-primary/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-display font-semibold text-sm text-navy">{opt.label}</span>
                            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-surface-card border border-outline shrink-0">
                              {submittingOpt === opt.id ? 'Saving...' : opt.previewBadge}
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs text-on-surface-muted">{opt.previewDesc}</p>
                        </button>
                      );
                    })}
                  </div>

                  {allowedRole && (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="Optional brief note to attach with your answer..."
                        className="flex-1 rounded-xl border border-outline bg-surface px-3.5 py-2 text-xs text-navy"
                      />
                      <InlineVoiceInput
                        ownerKey={`intenttwin-${scenario.id}-${allowedRole}`}
                        label="Voice Note"
                        onTranscript={(t) => setNoteDraft((prev) => (prev ? `${prev} ${t}` : t))}
                        onError={(msg) => showToast(msg, 'error')}
                      />
                    </div>
                  )}
                </div>

                {/* Blind Sealed Status Panel */}
                <div className="lg:col-span-5 p-6 rounded-3xl bg-surface-subtle/70 border border-outline flex flex-col items-center justify-center text-center gap-3 min-h-[260px]">
                  <div className="w-14 h-14 rounded-2xl bg-surface-card border border-outline shadow-xs flex items-center justify-center text-navy">
                    <Lock className="w-6 h-6" />
                  </div>
                  <h3 className="font-display font-bold text-base text-navy">
                    {scenario.clientSubmitted && scenario.devSubmitted
                      ? 'Ready to Compare'
                      : 'Awaiting Both Perspectives'}
                  </h3>
                  <div className="flex flex-col gap-1.5 text-xs text-on-surface-muted">
                    <div>
                      Client:{' '}
                      <strong className={scenario.clientSubmitted ? 'text-confirmed' : 'text-navy'}>
                        {scenario.clientSubmitted ? 'Submitted (sealed)' : 'Awaiting response'}
                      </strong>
                    </div>
                    <div>
                      Developer:{' '}
                      <strong className={scenario.devSubmitted ? 'text-confirmed' : 'text-navy'}>
                        {scenario.devSubmitted ? 'Submitted (sealed)' : 'Awaiting response'}
                      </strong>
                    </div>
                  </div>
                  <p className="text-[11px] text-on-surface-muted max-w-xs leading-relaxed mt-1">
                    Database security rules keep each stakeholder&apos;s answer sealed until both roles have submitted.
                  </p>
                  {isOwner && !scenario.clientSubmitted && (
                    <button
                      type="button"
                      onClick={() => setShowInvitePanel(true)}
                      className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy text-white text-xs font-semibold hover:bg-primary cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Invite Client Stakeholder
                    </button>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </WorkspaceLayout>
  );
}
