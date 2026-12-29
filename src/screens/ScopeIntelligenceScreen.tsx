import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  GitCompareArrows,
  PlusCircle,
  PencilLine,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  History,
  RotateCcw,
  Download,
  ChevronDown,
  ChevronUp,
  Save,
  Loader2,
  Check,
  X,
  MessageCircleQuestion,
  ShieldCheck,
  FilePlus2,
  Columns2,
} from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { ActionButton, EmptyStateIllustration } from '../components/MotionPrimitives';
import { useApp } from '../context/AppContext';
import { authenticatedFetch, parseApiErrorResponse } from '../lib/apiClient';
import {
  commitApprovedProjectVersion,
  fetchProjectVersions,
  fetchScopeComparisons,
  saveScopeComparisonDraft,
} from '../lib/round3Repo';
import type {
  ProjectVersionRecord,
  ScopeChangeItem,
  ScopeChangeType,
  ScopeComparisonMode,
} from '../types';

const CHANGE_META: Record<
  ScopeChangeType,
  { label: string; colorClass: string; borderClass: string; Icon: typeof PlusCircle }
> = {
  added: {
    label: 'Added requirement',
    colorClass: 'bg-confirmed-bg/70 text-confirmed border-confirmed/30',
    borderClass: 'border-l-4 border-l-confirmed',
    Icon: PlusCircle,
  },
  modified: {
    label: 'Modified requirement',
    colorClass: 'bg-unclear-bg/70 text-unclear border-unclear/30',
    borderClass: 'border-l-4 border-l-unclear',
    Icon: PencilLine,
  },
  removed: {
    label: 'Removed requirement',
    colorClass: 'bg-missing-bg/70 text-missing border-missing/30',
    borderClass: 'border-l-4 border-l-missing',
    Icon: Trash2,
  },
  unchanged: {
    label: 'Unchanged requirement',
    colorClass: 'bg-surface-subtle text-on-surface-muted border-outline',
    borderClass: 'border-l-4 border-l-outline-strong',
    Icon: CheckCircle2,
  },
  conflict: {
    label: 'Potential conflict',
    colorClass: 'bg-purple-500/12 text-purple-700 dark:text-purple-300 border-purple-500/30',
    borderClass: 'border-l-4 border-l-purple-500',
    Icon: AlertTriangle,
  },
  needs_clarification: {
    label: 'Needs clarification',
    colorClass: 'bg-sky-soft text-on-information-bg border-sky-accent/40',
    borderClass: 'border-l-4 border-l-sky-accent',
    Icon: HelpCircle,
  },
};

function downloadFile(name: string, content: string, mime = 'text/plain') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function ScopeIntelligenceScreen() {
  const {
    activeProject,
    user,
    navigate,
    reloadProjects,
    addCustomClarification,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<'compare' | 'history'>('compare');
  const [mobilePane, setMobilePane] = useState<'current' | 'new'>('new');
  const [mode, setMode] = useState<ScopeComparisonMode>('additional');
  const [newRequestText, setNewRequestText] = useState('');
  const [comparing, setComparing] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [approving, setApproving] = useState(false);
  const [confirmApproveOpen, setConfirmApproveOpen] = useState(false);

  const [draftId, setDraftId] = useState<string | undefined>(undefined);
  const [summary, setSummary] = useState('');
  const [engineLabel, setEngineLabel] = useState<'gemini-semantic' | 'deterministic' | null>(null);
  const [changes, setChanges] = useState<ScopeChangeItem[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editImpact, setEditImpact] = useState('');

  const [versions, setVersions] = useState<ProjectVersionRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [compareVerA, setCompareVerA] = useState<string>('');
  const [compareVerB, setCompareVerB] = useState<string>('');
  const [restoringVerId, setRestoringVerId] = useState<string | null>(null);

  const projectId = activeProject?.id;

  const loadData = useCallback(async (isInitialForProject = false) => {
    if (!projectId) return;
    setLoadingHistory(true);
    setLoadError(null);
    try {
      const [verList, compList] = await Promise.all([
        fetchProjectVersions(projectId),
        fetchScopeComparisons(projectId),
      ]);
      setVersions(verList);
      if (verList.length >= 2) {
        setCompareVerA(verList[1].id);
        setCompareVerB(verList[0].id);
      } else if (verList.length === 1) {
        setCompareVerA(verList[0].id);
        setCompareVerB(verList[0].id);
      } else {
        setCompareVerA('');
        setCompareVerB('');
      }
      if (isInitialForProject) {
        const latestDraft = compList.find((c) => c.status === 'draft' && c.baseVersion === (activeProject?.currentVersion || 1));
        if (latestDraft) {
          setDraftId(latestDraft.id);
          setMode(latestDraft.mode);
          setNewRequestText(latestDraft.newRequestText);
          setSummary(latestDraft.summary);
          setChanges(latestDraft.changes);
        }
      }
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to load scope comparisons and version history.'
      );
    } finally {
      setLoadingHistory(false);
    }
  }, [projectId]);

  useEffect(() => {
    let cancelled = false;
    setDraftId(undefined);
    setMode('additional');
    setNewRequestText('');
    setSummary('');
    setEngineLabel(null);
    setChanges([]);
    setExpandedId(null);
    setEditingId(null);
    setEditTitle('');
    setEditImpact('');
    setVersions([]);
    setCompareVerA('');
    setCompareVerB('');
    setConfirmApproveOpen(false);
    setRestoringVerId(null);
    setLoadError(null);

    if (!projectId) return;
    setLoadingHistory(true);
    void (async () => {
      try {
        const [verList, compList] = await Promise.all([
          fetchProjectVersions(projectId),
          fetchScopeComparisons(projectId),
        ]);
        if (cancelled) return;
        setVersions(verList);
        if (verList.length >= 2) {
          setCompareVerA(verList[1].id);
          setCompareVerB(verList[0].id);
        } else if (verList.length === 1) {
          setCompareVerA(verList[0].id);
          setCompareVerB(verList[0].id);
        }
        const latestDraft = compList.find((c) => c.status === 'draft' && c.baseVersion === (activeProject?.currentVersion || 1));
        if (latestDraft) {
          setDraftId(latestDraft.id);
          setMode(latestDraft.mode);
          setNewRequestText(latestDraft.newRequestText);
          setSummary(latestDraft.summary);
          setChanges(latestDraft.changes);
        }
      } catch (err) {
        if (cancelled) return;
        setLoadError(
          err instanceof Error ? err.message : 'Unable to load scope comparisons and version history.'
        );
      } finally {
        if (!cancelled) setLoadingHistory(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const counts = useMemo(() => {
    return {
      added: changes.filter((c) => c.changeType === 'added').length,
      modified: changes.filter((c) => c.changeType === 'modified').length,
      removed: changes.filter((c) => c.changeType === 'removed').length,
      conflict: changes.filter((c) => c.changeType === 'conflict').length,
      unchanged: changes.filter((c) => c.changeType === 'unchanged').length,
      accepted: changes.filter((c) => c.decision === 'accepted' && c.changeType !== 'unchanged').length,
      rejected: changes.filter((c) => c.decision === 'rejected').length,
    };
  }, [changes]);

  if (!activeProject) {
    return (
      <WorkspaceLayout breadcrumb="Scope Intelligence">
        <div className="p-12 rounded-3xl bg-surface-card border border-outline text-center max-w-xl mx-auto flex flex-col items-center">
          <EmptyStateIllustration variant="document" />
          <h1 className="font-display font-bold text-xl text-navy mt-4">No project selected</h1>
          <p className="mt-1.5 text-sm text-on-surface-muted">
            Select or create a project first to compare revised client requests and manage version history.
          </p>
          <ActionButton
            onClick={() => navigate('analyzer')}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4" />
            Analyze First Request
          </ActionButton>
        </div>
      </WorkspaceLayout>
    );
  }

  const currentVersion = activeProject.currentVersion || 1;
  const approvedReqs = activeProject.requirements || [];

  const handleCompare = async () => {
    if (comparing) return;
    if (newRequestText.trim().length < 10) {
      showToast('Enter at least 10 characters of revised or additional client instructions.', 'error');
      return;
    }
    setComparing(true);
    try {
      const res = await authenticatedFetch(`/api/projects/${activeProject.id}/scope/compare`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          newRequestText: newRequestText.trim(),
          existingRequirements: approvedReqs,
        }),
      });
      if (!res.ok) throw await parseApiErrorResponse(res, 'Scope comparison failed.');
      const data = await res.json();
      setSummary(data.summary || '');
      setChanges(Array.isArray(data.changes) ? data.changes : []);
      setEngineLabel(data.engine || 'deterministic');
      showToast(
        data.engine === 'gemini-semantic'
          ? 'Semantic scope comparison complete.'
          : 'Deterministic comparison complete.'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to compare scope.', 'error');
    } finally {
      setComparing(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!user?.uid || savingDraft || !newRequestText.trim()) return;
    setSavingDraft(true);
    try {
      const id = await saveScopeComparisonDraft({
        id: draftId,
        projectId: activeProject.id,
        ownerId: activeProject.ownerId,
        baseVersion: currentVersion,
        mode,
        newRequestText,
        summary,
        changes,
        status: 'draft',
      });
      setDraftId(id);
      showToast('Draft scope comparison saved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save draft comparison.', 'error');
    } finally {
      setSavingDraft(false);
    }
  };

  const setChangeDecision = (id: string, decision: ScopeChangeItem['decision']) => {
    setChanges((prev) => prev.map((c) => (c.id === id ? { ...c, decision } : c)));
  };

  const handleBulkDecision = (decision: 'accepted' | 'rejected') => {
    setChanges((prev) =>
      prev.map((c) => (c.changeType === 'unchanged' ? c : { ...c, decision }))
    );
  };

  const handleRequestClarification = async (chg: ScopeChangeItem) => {
    try {
      await addCustomClarification({
        relatedReqId: chg.originalReqId || '',
        relatedReq: chg.updatedTitle || chg.originalTitle || 'Scope change',
        priority: chg.impactLevel === 'High' ? 'high' : 'medium',
        question:
          chg.suggestedQuestion ||
          `Please clarify the exact expectations and scope boundary for: "${chg.updatedTitle}".`,
        reason: chg.impactReasoning || 'Raised during Scope Intelligence review.',
        selected: true,
      });
      setChangeDecision(chg.id, 'clarification_requested');
      showToast('Added clarification question to Clarification Center.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not add clarification.', 'error');
    }
  };

  const handleApproveVersion = async () => {
    if (approving || !user?.uid) return;
    const accepted = changes.filter((c) => c.decision === 'accepted' && c.changeType !== 'unchanged');
    if (accepted.length === 0) {
      showToast('Accept at least one added, modified, conflict, or removed change first.', 'error');
      return;
    }
    setApproving(true);
    try {
      const res = await authenticatedFetch(`/api/projects/${activeProject.id}/scope/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          baseRequirements: approvedReqs,
          changes,
          currentVersion,
        }),
      });
      if (!res.ok) throw await parseApiErrorResponse(res, 'Could not prepare approved scope.');
      const prepared = await res.json();

      const { versionNumber } = await commitApprovedProjectVersion({
        projectId: activeProject.id,
        ownerId: activeProject.ownerId,
        expectedBaseVersion: currentVersion, base: approvedReqs,
        authorUid: user.uid,
        authorName: user.name,
        label: `Version ${prepared.nextVersion} — ${mode === 'replacement' ? 'Replacement' : 'Scope Update'}`,
        changeSummary:
          summary ||
          `Approved ${prepared.acceptedChanges.length} scope change(s), rejected ${prepared.rejectedChanges.length}.`,
        approvedRequirements: prepared.approvedRequirements,
        draft: draftId ? {id:draftId,mode,newRequestText,summary,changes} : undefined,
        unresolvedDecisions: activeProject.clarifications.filter((q) => !q.answered),
        acceptedChanges: prepared.acceptedChanges,
        rejectedChanges: prepared.rejectedChanges,
        comparisonMode: mode,
        impactedReqIds: prepared.impactedReqIds || [],
      });

      setConfirmApproveOpen(false);
      setDraftId(undefined);
      setChanges([]);
      setNewRequestText('');
      setSummary('');
      await reloadProjects();
      await loadData();
      showToast(
        `Created approved version v${versionNumber}. Linked criteria & tests marked for review.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to approve new version.', 'error');
    } finally {
      setApproving(false);
    }
  };

  const handleRestoreVersion = async (ver: ProjectVersionRecord) => {
    if (restoringVerId || !user?.uid) return;
    if (!window.confirm(`Restore the requirements from v${ver.version} as a new revision? This replaces the current requirements and marks linked tests for review. Previous snapshots remain available.`)) return;
    setRestoringVerId(ver.id);
    try {
      const { versionNumber } = await commitApprovedProjectVersion({
        projectId: activeProject.id,
        ownerId: activeProject.ownerId,
        expectedBaseVersion: currentVersion, base: approvedReqs,
        authorUid: user.uid,
        authorName: user.name,
        label: `Version ${currentVersion + 1} (Restored from v${ver.version})`,
        changeSummary: `Restored requirement snapshot from v${ver.version}. Previous versions preserved.`,
        approvedRequirements: ver.approvedRequirements,
        unresolvedDecisions: ver.unresolvedDecisions,
        acceptedChanges: [],
        rejectedChanges: [],
        restoredFromVersion: ver.version,
        impactedReqIds: ver.approvedRequirements.map((r) => r.id),
      });
      await reloadProjects();
      await loadData();
      showToast(`Restored v${ver.version} as new revision v${versionNumber}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to restore version.', 'error');
    } finally {
      setRestoringVerId(null);
    }
  };

  const handleExportSummary = (ver: ProjectVersionRecord) => {
    const lines = [
      `# ${activeProject.name} — ${ver.label}`,
      `Version: v${ver.version}`,
      `Date: ${new Date(ver.createdAt).toLocaleString()}`,
      `Author: ${ver.authorName}`,
      '',
      `## Change Summary`,
      ver.changeSummary,
      '',
      `## Accepted Changes (${ver.acceptedChanges.length})`,
      ...ver.acceptedChanges.map((c) => `- [${c.changeType}] ${c.updatedTitle || c.originalTitle} (${c.impactLevel})`),
      '',
      `## Rejected Changes (${ver.rejectedChanges.length})`,
      ...ver.rejectedChanges.map((c) => `- [${c.changeType}] ${c.updatedTitle || c.originalTitle}`),
      '',
      `## Approved Requirements (${ver.approvedRequirements.length})`,
      ...ver.approvedRequirements.map((r) => `- [${r.classification.toUpperCase()}] ${r.title}`),
    ];
    downloadFile(
      `${activeProject.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-v${ver.version}-summary.md`,
      lines.join('\n'),
      'text/markdown'
    );
  };

  const verA = versions.find((v) => v.id === compareVerA);
  const verB = versions.find((v) => v.id === compareVerB);

  return (
    <WorkspaceLayout
      breadcrumb="Scope Intelligence"
      headerRight={
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-mint-soft border border-mint-accent/60 text-xs font-bold text-primary">
          v{currentVersion}
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-display font-bold text-primary mb-1">
              <GitCompareArrows className="w-3.5 h-3.5" />
              <span>Scope Intelligence · {activeProject.name}</span>
            </div>
            <h1 className="font-display font-extrabold text-[clamp(1.6rem,3vw,2.1rem)] text-navy tracking-tight">
              Scope Intelligence
            </h1>
            <p className="mt-1 text-sm text-on-surface-muted">
              See what changed before committing to additional work.
            </p>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-surface-subtle border border-outline self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setTab('compare')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                tab === 'compare' ? 'bg-surface-card text-navy shadow-xs' : 'text-on-surface-muted hover:text-navy'
              }`}
            >
              Compare Scope
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                tab === 'history' ? 'bg-surface-card text-navy shadow-xs' : 'text-on-surface-muted hover:text-navy'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              Version History ({versions.length})
            </button>
          </div>
        </div>

        {loadError && (
          <div className="p-4 rounded-2xl bg-status-conflict-bg border border-status-conflict-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-status-conflict">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              onClick={() => void loadData(false)}
              className="px-3 py-1.5 rounded-xl bg-surface-card border border-status-conflict-border text-status-conflict font-semibold hover:bg-surface cursor-pointer self-start sm:self-auto"
            >
              Retry
            </button>
          </div>
        )}

        {tab === 'compare' ? (
          <>
            {/* Mode Selector */}
            <div className="p-4 rounded-2xl bg-surface-card border border-outline flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-navy mr-1">Comparison Mode:</span>
                <button
                  type="button"
                  onClick={() => setMode('additional')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                    mode === 'additional'
                      ? 'bg-navy text-white border-navy'
                      : 'bg-surface border-outline text-on-surface-muted hover:text-navy'
                  }`}
                >
                  Additional client instructions
                </button>
                <button
                  type="button"
                  onClick={() => setMode('replacement')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                    mode === 'replacement'
                      ? 'bg-navy text-white border-navy'
                      : 'bg-surface border-outline text-on-surface-muted hover:text-navy'
                  }`}
                >
                  Complete replacement brief
                </button>
              </div>
              <span className="text-[11px] text-on-surface-muted">
                {mode === 'additional'
                  ? 'Unmentioned approved requirements remain protected and are never auto-removed.'
                  : 'Unmentioned existing items will be flagged as potential removals.'}
              </span>
            </div>

            {/* Mobile Tab Switcher */}
            <div className="lg:hidden grid grid-cols-2 gap-2 p-1 rounded-xl bg-surface-subtle border border-outline">
              <button
                type="button"
                onClick={() => setMobilePane('current')}
                className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  mobilePane === 'current' ? 'bg-surface-card text-navy shadow-xs' : 'text-on-surface-muted'
                }`}
              >
                Current Brief (v{currentVersion})
              </button>
              <button
                type="button"
                onClick={() => setMobilePane('new')}
                className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  mobilePane === 'new' ? 'bg-surface-card text-navy shadow-xs' : 'text-on-surface-muted'
                }`}
              >
                New Client Request
              </button>
            </div>

            {/* Side-by-side Desktop Comparison Input */}
            <div className="grid lg:grid-cols-2 gap-5">
              {/* Left: Current Approved Brief */}
              <div
                className={`p-5 rounded-2xl bg-surface-card border border-outline flex flex-col gap-3 ${
                  mobilePane === 'current' ? 'flex' : 'hidden lg:flex'
                }`}
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display font-bold text-base text-navy flex items-center gap-2">
                    <Columns2 className="w-4 h-4 text-primary" />
                    Current Approved Brief (v{currentVersion})
                  </h2>
                  <span className="text-xs font-semibold text-on-surface-muted">
                    {approvedReqs.length} items
                  </span>
                </div>
                {approvedReqs.length === 0 ? (
                  <p className="text-sm text-on-surface-muted py-8 text-center">
                    No requirements analyzed yet. Analyze a client request first.
                  </p>
                ) : (
                  <div className="flex flex-col gap-2 max-h-[380px] overflow-y-auto pr-1">
                    {approvedReqs.map((r) => (
                      <div
                        key={r.id}
                        className="p-3 rounded-xl bg-surface border border-outline text-xs flex flex-col gap-1"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold text-navy">{r.title}</span>
                          <span
                            className={`px-2 py-0.5 rounded-md font-bold uppercase text-[10px] shrink-0 ${
                              r.classification === 'confirmed'
                                ? 'bg-confirmed-bg/70 text-confirmed'
                                : r.classification === 'unclear'
                                  ? 'bg-unclear-bg/70 text-unclear'
                                  : r.classification === 'missing'
                                    ? 'bg-missing-bg/70 text-missing'
                                    : 'bg-surface-subtle text-on-surface-muted'
                            }`}
                          >
                            {r.classification}
                          </span>
                        </div>
                        {r.quote && (
                          <span className="text-[11px] text-on-surface-muted italic line-clamp-2">
                            &ldquo;{r.quote}&rdquo;
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Right: New Client Request */}
              <div
                className={`p-5 rounded-2xl bg-surface-card border border-outline flex flex-col gap-3 ${
                  mobilePane === 'new' ? 'flex' : 'hidden lg:flex'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display font-bold text-base text-navy">
                    New Client Request
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      setNewRequestText(
                        'We now want customers to pay a booking deposit online. Keep the existing staff approval process.'
                      )
                    }
                    className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                  >
                    Load deposit example
                  </button>
                </div>
                <textarea
                  value={newRequestText}
                  onChange={(e) => setNewRequestText(e.target.value)}
                  rows={10}
                  maxLength={8000}
                  placeholder="Paste the client's follow-up message, revised scope, or replacement brief here..."
                  className="w-full p-3.5 rounded-xl bg-surface border border-outline text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40 resize-y"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-on-surface-muted">
                    {newRequestText.length} / 8,000 characters
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={savingDraft || !newRequestText.trim()}
                      onClick={() => void handleSaveDraft()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-outline bg-surface text-xs font-semibold text-navy hover:bg-surface-subtle cursor-pointer disabled:opacity-50"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {savingDraft ? 'Saving...' : 'Save Draft'}
                    </button>
                    <ActionButton
                      disabled={comparing}
                      onClick={() => void handleCompare()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-dark cursor-pointer disabled:opacity-60"
                    >
                      {comparing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <GitCompareArrows className="w-3.5 h-3.5" />
                      )}
                      {comparing ? 'Comparing...' : 'Compare Requirements'}
                    </ActionButton>
                  </div>
                </div>
              </div>
            </div>

            {/* Change Summary & Review Cards */}
            {changes.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col gap-4"
              >
                <div className="p-5 rounded-2xl bg-surface-card border border-outline flex flex-col gap-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display font-bold text-lg text-navy">
                        Change Summary &amp; Impact Analysis
                      </h2>
                      <p className="text-xs text-on-surface-muted mt-0.5">
                        {summary}
                        {engineLabel && (
                          <span className="ml-2 font-semibold text-primary">
                            ({engineLabel === 'gemini-semantic' ? 'Gemini Semantic Comparison' : 'Deterministic Diff'})
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleBulkDecision('accepted')}
                        className="px-3 py-1.5 rounded-lg border border-confirmed/30 bg-confirmed-bg/60 text-confirmed text-xs font-semibold cursor-pointer"
                      >
                        Accept All Changes
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBulkDecision('rejected')}
                        className="px-3 py-1.5 rounded-lg border border-missing/30 bg-missing-bg/60 text-missing text-xs font-semibold cursor-pointer"
                      >
                        Reject All
                      </button>
                      <ActionButton
                        onClick={() => setConfirmApproveOpen(true)}
                        disabled={counts.accepted === 0 || approving}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-navy text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Create New Version ({counts.accepted} accepted)
                      </ActionButton>
                    </div>
                  </div>

                  {/* Counters */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
                    <div className="p-2.5 rounded-xl bg-confirmed-bg/50 border border-confirmed/20">
                      <div className="text-lg font-extrabold text-confirmed tabular-nums">{counts.added}</div>
                      <div className="text-[11px] font-medium text-on-surface-muted">Added</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-unclear-bg/50 border border-unclear/20">
                      <div className="text-lg font-extrabold text-unclear tabular-nums">{counts.modified}</div>
                      <div className="text-[11px] font-medium text-on-surface-muted">Modified</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-missing-bg/50 border border-missing/20">
                      <div className="text-lg font-extrabold text-missing tabular-nums">{counts.removed}</div>
                      <div className="text-[11px] font-medium text-on-surface-muted">Removed</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/20">
                      <div className="text-lg font-extrabold text-purple-700 dark:text-purple-300 tabular-nums">
                        {counts.conflict}
                      </div>
                      <div className="text-[11px] font-medium text-on-surface-muted">Conflicts</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-surface-subtle border border-outline col-span-2 sm:col-span-1">
                      <div className="text-lg font-extrabold text-navy tabular-nums">{counts.unchanged}</div>
                      <div className="text-[11px] font-medium text-on-surface-muted">Unchanged</div>
                    </div>
                  </div>
                </div>

                {/* Change Cards */}
                <div className="flex flex-col gap-3">
                  {changes.map((chg) => {
                    const meta = CHANGE_META[chg.changeType];
                    const Icon = meta.Icon;
                    const expanded = expandedId === chg.id;
                    const isEditing = editingId === chg.id;

                    return (
                      <div
                        key={chg.id}
                        className={`p-4 sm:p-5 rounded-2xl bg-surface-card border border-outline ${meta.borderClass} flex flex-col gap-3`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${meta.colorClass}`}
                              >
                                <Icon className="w-3 h-3" />
                                {meta.label}
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-surface-subtle border border-outline text-[11px] font-semibold text-navy">
                                Impact: {chg.impactLevel}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[11px] font-bold capitalize ${
                                  chg.decision === 'accepted'
                                    ? 'bg-confirmed-bg/70 text-confirmed'
                                    : chg.decision === 'rejected'
                                      ? 'bg-missing-bg/70 text-missing'
                                      : chg.decision === 'clarification_requested'
                                        ? 'bg-sky-soft text-on-information-bg'
                                        : 'bg-surface-subtle text-on-surface-muted'
                                }`}
                              >
                                {chg.decision.replace('_', ' ')}
                              </span>
                            </div>

                            {isEditing ? (
                              <div className="flex flex-col gap-2 mt-1">
                                <input
                                  value={editTitle}
                                  onChange={(e) => setEditTitle(e.target.value)}
                                  className="px-3 py-1.5 rounded-lg border border-outline bg-surface text-sm font-semibold text-navy"
                                />
                                <textarea
                                  value={editImpact}
                                  onChange={(e) => setEditImpact(e.target.value)}
                                  rows={2}
                                  className="px-3 py-1.5 rounded-lg border border-outline bg-surface text-xs text-on-surface"
                                />
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setChanges((prev) =>
                                        prev.map((c) =>
                                          c.id === chg.id
                                            ? { ...c, updatedTitle: editTitle.trim() || c.updatedTitle, implementationImpact: editImpact.trim() || c.implementationImpact }
                                            : c
                                        )
                                      );
                                      setEditingId(null);
                                    }}
                                    className="px-3 py-1 rounded-lg bg-primary text-white text-xs font-semibold cursor-pointer"
                                  >
                                    Save Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingId(null)}
                                    className="px-3 py-1 rounded-lg border border-outline text-xs font-semibold cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <h3 className="font-display font-bold text-sm sm:text-base text-navy">
                                  {chg.updatedTitle || chg.originalTitle}
                                </h3>
                                {chg.originalTitle && chg.originalTitle !== chg.updatedTitle && (
                                  <p className="text-xs text-on-surface-muted">
                                    Previously: <span className="line-through">{chg.originalTitle}</span>
                                  </p>
                                )}
                                {chg.evidenceQuote && (
                                  <p className="text-xs italic text-on-surface-muted border-l-2 border-primary/40 pl-2.5">
                                    &ldquo;{chg.evidenceQuote}&rdquo;
                                  </p>
                                )}
                              </>
                            )}
                          </div>

                          {/* Row Actions */}
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {chg.changeType !== 'unchanged' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setChangeDecision(chg.id, 'accepted')}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                                    chg.decision === 'accepted'
                                      ? 'bg-confirmed text-white border-confirmed'
                                      : 'bg-surface border-outline text-confirmed hover:bg-confirmed-bg/60'
                                  }`}
                                >
                                  <Check className="w-3 h-3" /> Accept
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setChangeDecision(chg.id, 'rejected')}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                                    chg.decision === 'rejected'
                                      ? 'bg-missing text-white border-missing'
                                      : 'bg-surface border-outline text-missing hover:bg-missing-bg/60'
                                  }`}
                                >
                                  <X className="w-3 h-3" /> Reject
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingId(chg.id);
                                    setEditTitle(chg.updatedTitle || chg.originalTitle);
                                    setEditImpact(chg.implementationImpact);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-outline bg-surface text-navy hover:bg-surface-subtle cursor-pointer"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleRequestClarification(chg)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-outline bg-surface text-on-information-bg hover:bg-sky-soft cursor-pointer"
                                >
                                  <MessageCircleQuestion className="w-3 h-3" /> Clarify
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => setExpandedId(expanded ? null : chg.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-outline bg-surface text-on-surface-muted hover:text-navy cursor-pointer"
                            >
                              Impact {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                            </button>
                          </div>
                        </div>

                        <AnimatePresence>
                          {expanded && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              className="overflow-hidden"
                            >
                              <div className="pt-3 mt-1 border-t border-outline grid sm:grid-cols-2 gap-3 text-xs">
                                <div>
                                  <div className="font-bold text-navy mb-0.5">Implementation Impact</div>
                                  <p className="text-on-surface-muted">{chg.implementationImpact || 'Not specified.'}</p>
                                  <div className="font-bold text-navy mt-2 mb-0.5">Why {chg.impactLevel}?</div>
                                  <p className="text-on-surface-muted">{chg.impactReasoning || 'Qualitative review needed.'}</p>
                                </div>
                                <div>
                                  {chg.dependencies.length > 0 && (
                                    <>
                                      <div className="font-bold text-navy mb-0.5">Dependencies</div>
                                      <ul className="list-disc pl-4 text-on-surface-muted">
                                        {chg.dependencies.map((d, i) => <li key={i}>{d}</li>)}
                                      </ul>
                                    </>
                                  )}
                                  {chg.suggestedQuestion && (
                                    <div className="mt-2 p-2.5 rounded-xl bg-mint-tint/60 border border-mint-accent/60 text-navy">
                                      <strong>Suggested Client Question:</strong> {chg.suggestedQuestion}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </>
        ) : (
          /* Version History Timeline & Compare */
          <div className="flex flex-col gap-5">
            {loadingHistory ? (
              <div className="p-8 rounded-2xl bg-surface-card border border-outline flex items-center justify-center gap-2 text-sm text-on-surface-muted">
                <Loader2 className="w-4 h-4 animate-spin text-primary" /> Loading version history...
              </div>
            ) : versions.length === 0 ? (
              <div className="p-10 rounded-2xl bg-surface-card border border-outline text-center text-sm text-on-surface-muted">
                No approved scope revisions recorded yet. Compare a new client instruction and click <strong>Create New Version</strong> to snapshot v2.
              </div>
            ) : (
              <>
                {versions.length >= 2 && (
                  <div className="p-5 rounded-2xl bg-surface-card border border-outline flex flex-col gap-3">
                    <h2 className="font-display font-bold text-base text-navy">Compare Two Versions</h2>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <select
                        value={compareVerA}
                        onChange={(e) => setCompareVerA(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-outline bg-surface text-xs font-semibold text-navy"
                      >
                        {versions.map((v) => (
                          <option key={v.id} value={v.id}>{v.label}</option>
                        ))}
                      </select>
                      <select
                        value={compareVerB}
                        onChange={(e) => setCompareVerB(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-outline bg-surface text-xs font-semibold text-navy"
                      >
                        {versions.map((v) => (
                          <option key={v.id} value={v.id}>{v.label}</option>
                        ))}
                      </select>
                    </div>
                    {verA && verB && (() => {
                      const keyOf = (r: { id: string; title: string }) => r.id || r.title.trim().toLowerCase();
                      const mapA = new Map(verA.approvedRequirements.map((r) => [keyOf(r), r]));
                      const mapB = new Map(verB.approvedRequirements.map((r) => [keyOf(r), r]));
                      const added = verB.approvedRequirements.filter((r) => !mapA.has(keyOf(r)));
                      const removed = verA.approvedRequirements.filter((r) => !mapB.has(keyOf(r)));
                      const changed = verB.approvedRequirements
                        .filter((r) => mapA.has(keyOf(r)) && mapA.get(keyOf(r))!.classification !== r.classification)
                        .map((r) => ({ from: mapA.get(keyOf(r))!, to: r }));
                      const unchangedCount = verB.approvedRequirements.filter(
                        (r) => mapA.has(keyOf(r)) && mapA.get(keyOf(r))!.classification === r.classification
                      ).length;

                      return (
                        <div className="flex flex-col gap-3 pt-2 text-xs">
                          <div className="flex flex-wrap gap-2">
                            <span className="px-2 py-0.5 rounded-md bg-status-confirmed-bg border border-status-confirmed-border text-status-confirmed font-semibold">
                              +{added.length} added
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-status-conflict-bg border border-status-conflict-border text-status-conflict font-semibold">
                              −{removed.length} removed
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-status-unclear-bg border border-status-unclear-border text-status-unclear font-semibold">
                              ~{changed.length} changed
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-surface-subtle border border-outline text-on-surface-muted font-semibold">
                              {unchangedCount} unchanged
                            </span>
                          </div>
                          {added.length === 0 && removed.length === 0 && changed.length === 0 ? (
                            <p className="text-on-surface-muted">No requirement differences between v{verA.version} and v{verB.version}.</p>
                          ) : (
                            <ul className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                              {added.map((r) => (
                                <li key={`add-${keyOf(r)}`} className="p-2 rounded-lg bg-status-confirmed-bg border border-status-confirmed-border text-navy">
                                  <span className="font-bold text-status-confirmed mr-1.5">ADDED</span>
                                  [{r.classification}] {r.title}
                                </li>
                              ))}
                              {removed.map((r) => (
                                <li key={`rm-${keyOf(r)}`} className="p-2 rounded-lg bg-status-conflict-bg border border-status-conflict-border text-navy">
                                  <span className="font-bold text-status-conflict mr-1.5">REMOVED</span>
                                  [{r.classification}] {r.title}
                                </li>
                              ))}
                              {changed.map(({ from, to }) => (
                                <li key={`chg-${keyOf(to)}`} className="p-2 rounded-lg bg-status-unclear-bg border border-status-unclear-border text-navy">
                                  <span className="font-bold text-status-unclear mr-1.5">CHANGED</span>
                                  {to.title} ({from.classification} → {to.classification})
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}

                <div className="flex flex-col gap-3">
                  {versions.map((ver) => (
                    <div
                      key={ver.id}
                      className="p-5 rounded-2xl bg-surface-card border border-outline flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-navy text-white text-xs font-bold">
                            v{ver.version}
                          </span>
                          <span className="font-display font-bold text-navy">{ver.label}</span>
                        </div>
                        <p className="text-xs text-on-surface-muted">{ver.changeSummary}</p>
                        <div className="text-[11px] text-on-surface-muted">
                          {new Date(ver.createdAt).toLocaleString()} · {ver.authorName} · {ver.approvedRequirements.length} requirements · {ver.acceptedChanges.length} accepted / {ver.rejectedChanges.length} rejected
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleExportSummary(ver)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-outline bg-surface text-xs font-semibold text-navy hover:bg-surface-subtle cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" /> Download
                        </button>
                        <button
                          type="button"
                          disabled={restoringVerId === ver.id}
                          onClick={() => void handleRestoreVersion(ver)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary/10 border border-primary/30 text-xs font-semibold text-primary hover:bg-primary/20 cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          {restoringVerId === ver.id ? 'Restoring...' : 'Restore as New Version'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Confirmation Modal */}
      <AnimatePresence>
        {confirmApproveOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-navy-deep/45 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="w-full max-w-md rounded-2xl bg-surface-card border border-outline shadow-2xl p-6 flex flex-col gap-4"
            >
              <h3 className="font-display font-bold text-lg text-navy">
                Create Approved Version v{currentVersion + 1}?
              </h3>
              <p className="text-sm text-on-surface-muted">
                This will apply <strong>{counts.accepted} accepted</strong> scope change(s), preserve historical versions, and flag any linked acceptance criteria or test cases as <strong>Needs Review</strong>. Rejected changes ({counts.rejected}) will not modify your approved scope.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={approving}
                  onClick={() => setConfirmApproveOpen(false)}
                  className="px-4 py-2 rounded-xl border border-outline text-xs font-semibold text-navy cursor-pointer"
                >
                  Cancel
                </button>
                <ActionButton
                  disabled={approving}
                  onClick={() => void handleApproveVersion()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {approving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  {approving ? 'Committing...' : `Confirm v${currentVersion + 1}`}
                </ActionButton>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </WorkspaceLayout>
  );
}
