import { useEffect, useRef, useState } from 'react';
import {
  Undo2,
  Redo2,
  Copy,
  Printer,
  Download,
  Plus,
  CheckCircle2,
  FileText,
  X,
  Gauge,
  AlertCircle,
  RotateCcw,
  History,
  Save,
  FolderOpen,
  FilePlus2,
  Loader2,
  BookOpenCheck,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { ActionButton, EASE_OUT_EXPO, EmptyStateIllustration } from '../components/MotionPrimitives';
import { HoloDeliverableCheckbox } from '../components/HoloDeliverableCheckbox';
import { BriefAudioPlayer } from '../components/BriefAudioPlayer';
import { useApp } from '../context/AppContext';
import { copyTextToClipboard } from '../lib/clipboard';
import { useVoice } from '../context/VoiceContext';
import { markProjectAudioSummariesOutdated } from '../lib/firestoreRepo';
import type { BriefProvenance, BriefSection, BriefVersionRecord } from '../types';

const PROVENANCE_META: Record<BriefProvenance, { label: string; badgeClass: string }> = {
  confirmed: { label: 'Original Confirmed', badgeClass: 'bg-confirmed-bg text-on-confirmed-bg' },
  approved: { label: 'Mutually Approved', badgeClass: 'bg-mint-soft text-on-mint-accent border border-mint-accent/60' },
  user: { label: 'User-Added', badgeClass: 'bg-information-bg text-on-information-bg' },
  tbc: { label: 'To be confirmed', badgeClass: 'bg-unclear-bg text-on-unclear-bg' },
};

export function EditableBriefScreen() {
  const {
    activeProject,
    navigate,
    showToast,
    briefSaveState,
    briefSaveError,
    saveBriefChanges,
    loadBriefVersions,
    restoreBriefVersion,
    toggleDeliverable,
    addDeliverable,
  } = useApp();
  const { openClara } = useVoice();

  const [draftTitle, setDraftTitle] = useState('');
  const [draftSections, setDraftSections] = useState<BriefSection[]>([]);
  const [dirty, setDirty] = useState(false);
  const [undoStack, setUndoStack] = useState<BriefSection[][]>([]);
  const [redoStack, setRedoStack] = useState<BriefSection[][]>([]);
  const [printPreview, setPrintPreview] = useState(false);
  const [checklistSort, setChecklistSort] = useState<'default' | 'pending' | 'completed'>('default');

  const [showAddSection, setShowAddSection] = useState(false);
  const [newSecTitle, setNewSecTitle] = useState('');
  const [newSecBody, setNewSecBody] = useState('');
  const [newSecProv, setNewSecProv] = useState<BriefProvenance>('user');
  const [newDeliverableBySec, setNewDeliverableBySec] = useState<Record<string, string>>({});

  const [showHistory, setShowHistory] = useState(false);
  const [versions, setVersions] = useState<BriefVersionRecord[]>([]);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);

  const autosaveTimerRef = useRef<number | null>(null);
  const editRevisionRef = useRef(0);

  useEffect(() => {
    if (!activeProject) return;
    setDraftTitle(activeProject.name);
    setDraftSections(activeProject.briefSections);
    setUndoStack([]);
    setRedoStack([]);
    setDirty(false);
  }, [activeProject?.id]);

  // Keep checklist items synced when toggled directly in Firestore
  useEffect(() => {
    if (!activeProject) return;
    setDraftSections((prev) =>
      prev.map((sec) => {
        const fresh = activeProject.briefSections.find((s) => s.id === sec.id);
        return fresh ? { ...sec, checklist: fresh.checklist } : sec;
      })
    );
  }, [activeProject?.deliverables]);

  // Debounced autosave (1.2s) with revision check so newer edits stay dirty
  useEffect(() => {
    if (!dirty || !activeProject) return;
    if (autosaveTimerRef.current !== null) window.clearTimeout(autosaveTimerRef.current);
    const savedRevision = (editRevisionRef.current += 1);
    const projectId = activeProject.id;
    autosaveTimerRef.current = window.setTimeout(() => {
      void saveBriefChanges(draftTitle, draftSections)
        .then((ok) => {
          if (ok && editRevisionRef.current === savedRevision) {
            setDirty(false);
          }
          if (ok) {
            void markProjectAudioSummariesOutdated(projectId).catch(() => {});
          }
        })
        .catch(() => {});
    }, 1200);
    return () => {
      if (autosaveTimerRef.current !== null) window.clearTimeout(autosaveTimerRef.current);
    };
  }, [dirty, draftTitle, draftSections, activeProject?.id, saveBriefChanges]);

  useEffect(() => {
    if (!showHistory || !activeProject) return;
    setLoadingVersions(true);
    loadBriefVersions(activeProject.id)
      .then((list) => setVersions(list))
      .catch(() => setVersions([]))
      .finally(() => setLoadingVersions(false));
  }, [showHistory, activeProject?.id, loadBriefVersions]);

  if (!activeProject) {
    return (
      <WorkspaceLayout breadcrumb="Project Brief Editor">
        <div className="p-12 rounded-3xl bg-surface-card border border-outline text-center max-w-xl mx-auto flex flex-col items-center">
          <EmptyStateIllustration variant="document" />
          <span className="sr-only"><FolderOpen /></span>
          <h1 className="font-display font-bold text-xl text-navy mt-4">No project selected</h1>
          <p className="mt-1.5 text-sm text-on-surface-muted">
            Select or create a project to edit, version, and export its structured brief.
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

  const commitSections = (next: BriefSection[]) => {
    setUndoStack((s) => [...s.slice(-20), draftSections]);
    setRedoStack([]);
    setDraftSections(next);
    setDirty(true);
  };

  const handleManualSaveSnapshot = async () => {
    if (autosaveTimerRef.current !== null) window.clearTimeout(autosaveTimerRef.current);
    const label = `Saved snapshot (${new Date().toLocaleTimeString()})`;
    const ok = await saveBriefChanges(draftTitle, draftSections, label);
    if (ok) {
      setDirty(false);
      showToast('Snapshot saved to version history.');
      if (showHistory) {
        const list = await loadBriefVersions(activeProject.id);
        setVersions(list);
      }
    }
  };

  const handleRestore = async (v: BriefVersionRecord) => {
    const ok = await restoreBriefVersion(v);
    if (ok) {
      setDraftTitle(v.title);
      setDraftSections(v.sections);
      setDirty(false);
      setConfirmRestoreId(null);
      setShowHistory(false);
    }
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [draftSections, ...r]);
    setUndoStack((u) => u.slice(0, -1));
    setDraftSections(prev);
    setDirty(true);
    showToast('Change undone.', 'info');
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[0];
    setUndoStack((u) => [...u, draftSections]);
    setRedoStack((r) => r.slice(1));
    setDraftSections(next);
    setDirty(true);
    showToast('Change redone.', 'info');
  };

  const handleAddSection = () => {
    if (!newSecTitle.trim()) return;
    commitSections([
      ...draftSections,
      {
        id: `sec-${Date.now()}`,
        title: newSecTitle.trim(),
        provenance: newSecProv,
        evidence: 'Added directly in Editable Project Brief.',
        body: newSecBody.trim() || 'Click to add details for this section.',
      },
    ]);
    setNewSecTitle('');
    setNewSecBody('');
    setShowAddSection(false);
    showToast('New section added to brief.');
  };

  const handleAddDeliverable = async (sectionId: string) => {
    const text = (newDeliverableBySec[sectionId] || '').trim();
    if (!text) return;
    try {
      await addDeliverable(sectionId, text);
      setNewDeliverableBySec((prev) => ({ ...prev, [sectionId]: '' }));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to add deliverable.', 'error');
    }
  };

  // Scope revisions are separate from saved editorial snapshots. Render the
  // active requirements at export time without rewriting the user's prose.
  const scopeVersion = activeProject.currentVersion || 1;
  const scopeLines = scopeVersion > 1
    ? activeProject.requirements.map((r) =>
        '[' + r.classification.toUpperCase() + (r.needsReview ? ' · REVIEW' : '') + '] ' + r.title)
    : [];
  const scopeHeading = 'Current scope · v' + scopeVersion;
  const scopeNote = 'Use this list if earlier brief sections differ. Only confirmed items are in scope.';

  const buildPlainText = () => {
    const header = `${draftTitle}\nPrepared with BriefReady – IntentTwin (Team Fusion) · ${activeProject.type}\nClient: ${activeProject.senderName}\n\n`;
    const body = draftSections
      .map((s) => {
        const prov = PROVENANCE_META[s.provenance].label;
        const checklist = s.checklist
          ? '\n' + s.checklist.map((c) => `[${c.checked ? 'x' : ' '}] ${c.text}`).join('\n')
          : '';
        return `${s.title} (${prov})\n${s.body}${checklist}\nSource: ${s.evidence}`;
      })
      .join('\n\n---\n\n');
    const scope = scopeLines.length
      ? [scopeHeading, scopeNote, ...scopeLines, '', '---', ''].join('\n') + '\n'
      : '';
    return header + scope + body;
  };

  const handleCopyBrief = async () => {
    const ok = await copyTextToClipboard(buildPlainText());
    showToast(
      ok
        ? 'Entire project brief copied to clipboard.'
        : 'Unable to copy automatically. Use Download (.txt) instead.',
      ok ? 'success' : 'error'
    );
  };

  const handleCopySection = async (sec: BriefSection) => {
    const checklist = sec.checklist?.length
      ? '\n' + sec.checklist.map((c) => `[${c.checked ? 'x' : ' '}] ${c.text}`).join('\n')
      : '';
    const ok = await copyTextToClipboard(`${sec.title}\n${sec.body}${checklist}`);
    showToast(
      ok ? `Copied "${sec.title}".` : 'Unable to copy automatically. Select and copy manually.',
      ok ? 'success' : 'error'
    );
  };

  const handleDownloadText = () => {
    const blob = new Blob([buildPlainText()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(draftTitle || 'project-brief').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Project brief downloaded (.txt).');
  };

  return (
    <WorkspaceLayout
      breadcrumb="Project Brief Editor"
      headerRight={
        <div className="flex items-center gap-2 no-print">
          {briefSaveState === 'error' ? (
            <button
              type="button"
              onClick={() => void handleManualSaveSnapshot()}
              className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-missing hover:underline cursor-pointer whitespace-nowrap"
            >
              <AlertCircle className="w-3.5 h-3.5" />
              Save Failed — Retry
            </button>
          ) : briefSaveState === 'saving' ? (
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-on-surface-muted whitespace-nowrap">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
              Saving...
            </span>
          ) : dirty ? (
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-unclear whitespace-nowrap">
              Unsaved changes
            </span>
          ) : briefSaveState === 'saved' ? (
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-confirmed whitespace-nowrap">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Saved
            </span>
          ) : null}

          <button
            type="button"
            onClick={() => navigate('readiness')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-outline bg-surface-card text-xs font-semibold text-navy hover:bg-surface-subtle cursor-pointer whitespace-nowrap"
          >
            <Gauge className="w-3.5 h-3.5" />
            Readiness
          </button>
          <ActionButton
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-navy text-white text-xs font-semibold hover:bg-primary whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Export PDF
          </ActionButton>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        {/* Floating Editing Toolbar */}
        <div className="no-print sticky top-[72px] z-20 p-3 rounded-2xl br-glass border border-outline shadow-[var(--shadow-soft)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={undoStack.length === 0}
              onClick={handleUndo}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-outline bg-surface-card text-xs font-semibold hover:bg-surface-subtle disabled:opacity-40 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" /> Undo
            </button>
            <button
              type="button"
              disabled={redoStack.length === 0}
              onClick={handleRedo}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-outline bg-surface-card text-xs font-semibold hover:bg-surface-subtle disabled:opacity-40 cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" /> Redo
            </button>
            <button
              type="button"
              onClick={() => void handleManualSaveSnapshot()}
              disabled={briefSaveState === 'saving'}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-navy text-white text-xs font-semibold hover:bg-primary disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Save Snapshot
            </button>
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-outline bg-surface-card text-xs font-semibold hover:bg-surface-subtle cursor-pointer"
            >
              <History className="w-3.5 h-3.5" /> History
            </button>
            <button
              type="button"
              onClick={() => setShowAddSection((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-mint-soft text-on-mint-accent text-xs font-semibold hover:bg-primary hover:text-white transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Section
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleCopyBrief()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-outline bg-surface-card text-xs font-semibold hover:bg-surface-subtle cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" /> Copy All
            </button>
            <button
              type="button"
              onClick={() => setPrintPreview((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                printPreview ? 'bg-navy text-white border-navy' : 'bg-surface-card border-outline text-navy hover:bg-surface-subtle'
              }`}
            >
              {printPreview ? 'Edit Mode' : 'Print Preview'}
            </button>
            <button
              type="button"
              onClick={handleDownloadText}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-outline bg-surface-card text-xs font-semibold hover:bg-surface-subtle cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export .txt
            </button>
            <button
              type="button"
              onClick={() =>
                openClara({
                  mode: 'readback',
                  autoPrompt:
                    'Please read back my confirmed project requirements, deliverables, any explicitly stated deadlines or budgets, and list what still needs confirmation.',
                })
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-mint-soft border border-mint-accent text-on-mint-accent text-xs font-semibold hover:bg-primary hover:text-white transition-colors cursor-pointer"
            >
              <BookOpenCheck className="w-3.5 h-3.5" /> Read Back My Requirements
            </button>
          </div>
        </div>

        {/* Audio Summary Player (Gemini Grounded Script + Browser Speech Synthesis) */}
        <BriefAudioPlayer
          projectId={activeProject.id}
          ownerId={activeProject.ownerId}
          projectName={draftTitle || activeProject.name}
          briefVersion={activeProject.briefVersion || 1}
          sections={draftSections}
          unresolvedCount={
            activeProject.clarifications.filter((q) => !q.answered).length +
            activeProject.requirements.filter((r) => r.classification === 'missing' || r.classification === 'unclear').length
          }
        />

        {/* Version History Panel */}
        {showHistory && (
          <div className="no-print p-5 rounded-3xl bg-surface-card border border-primary/35 shadow-sm flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-navy">Version History</h2>
              <button type="button" onClick={() => setShowHistory(false)} className="p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            {loadingVersions ? (
              <div className="text-xs text-on-surface-muted flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading saved snapshots...
              </div>
            ) : versions.length === 0 ? (
              <p className="text-xs text-on-surface-muted">
                No snapshots saved yet. Click <strong>Save Snapshot</strong> to capture a restorable version.
              </p>
            ) : (
              <div className="flex flex-col divide-y divide-outline">
                {versions.map((v) => (
                  <div key={v.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-semibold text-navy">
                        v{v.version} · {v.label}
                      </div>
                      <div className="text-[11px] text-on-surface-muted">
                        {new Date(v.createdAt).toLocaleString()} · {v.sections.length} sections
                      </div>
                    </div>
                    {confirmRestoreId === v.id ? (
                      <div className="flex items-center gap-1.5">
                        <span className="text-unclear font-semibold">Restore?</span>
                        <button
                          type="button"
                          onClick={() => void handleRestore(v)}
                          className="px-2.5 py-1 rounded-lg bg-primary text-white font-semibold cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRestoreId(null)}
                          className="px-2.5 py-1 rounded-lg bg-surface-subtle text-navy font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmRestoreId(v.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-outline bg-surface font-semibold text-navy hover:bg-surface-subtle cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> Restore
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Add Section Form */}
        {showAddSection && (
          <div className="no-print p-5 rounded-3xl bg-surface-card border border-primary/35 shadow-sm flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-navy">Add Section</h2>
              <button type="button" onClick={() => setShowAddSection(false)} className="p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="Section title..."
                value={newSecTitle}
                onChange={(e) => setNewSecTitle(e.target.value)}
                className="sm:col-span-2 rounded-xl border border-outline bg-surface px-3.5 py-2 text-sm"
              />
              <select
                value={newSecProv}
                onChange={(e) => setNewSecProv(e.target.value as BriefProvenance)}
                className="rounded-xl border border-outline bg-surface px-3 py-2 text-xs font-medium"
              >
                <option value="user">User-Added</option>
                <option value="confirmed">Original Confirmed</option>
                <option value="approved">Mutually Approved</option>
                <option value="tbc">To be confirmed</option>
              </select>
            </div>
            <textarea
              rows={3}
              placeholder="Write section details..."
              value={newSecBody}
              onChange={(e) => setNewSecBody(e.target.value)}
              className="rounded-xl border border-outline bg-surface px-3.5 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAddSection(false)} className="px-3 py-1.5 text-xs text-on-surface-muted cursor-pointer">Cancel</button>
              <button type="button" onClick={handleAddSection} className="px-4 py-1.5 rounded-xl bg-navy text-white text-xs font-semibold cursor-pointer">Insert Section</button>
            </div>
          </div>
        )}

        {/* Save error alert */}
        {briefSaveError && (
          <div
            role="alert"
            className="no-print p-3.5 rounded-2xl bg-missing-bg border border-missing/35 text-on-missing-bg flex flex-wrap items-center justify-between gap-3 text-xs font-medium"
          >
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {briefSaveError}
            </span>
            <button
              type="button"
              onClick={() => void handleManualSaveSnapshot()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-missing text-white text-xs font-semibold cursor-pointer hover:opacity-90"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retry Save
            </button>
          </div>
        )}

        {/* Provenance Legend */}
        <div className="no-print flex flex-wrap items-center gap-2 text-xs text-on-surface-muted px-1">
          <span className="font-semibold text-navy">Scope Provenance:</span>
          {(['confirmed', 'approved', 'user', 'tbc'] as BriefProvenance[]).map((p) => (
            <span key={p} className={`px-2.5 py-0.5 rounded-full font-semibold ${PROVENANCE_META[p].badgeClass}`}>
              {PROVENANCE_META[p].label}
            </span>
          ))}
        </div>

        {/* Document Workspace */}
        <div className={printPreview ? 'max-w-3xl mx-auto w-full' : 'grid lg:grid-cols-12 gap-6 items-start'}>
          {!printPreview && (
            <nav
              aria-label="Document Outline"
              className="no-print lg:col-span-3 lg:sticky lg:top-36 p-4 rounded-2xl bg-surface-card border border-outline shadow-[var(--shadow-soft)]"
            >
              <div className="flex items-center justify-between mb-3 px-2">
                <span className="font-display font-bold text-sm text-navy">Outline</span>
                <span className="text-xs text-on-surface-muted tabular-nums">{draftSections.length}</span>
              </div>
              <div className="flex flex-col gap-0.5 max-h-[60vh] overflow-y-auto">
                {draftSections.map((sec, idx) => (
                  <button
                    type="button"
                    key={sec.id}
                    aria-controls={`brief-section-${sec.id}`}
                    onClick={() => {
                      const section = document.getElementById(`brief-section-${sec.id}`);
                      section?.focus({ preventScroll: true });
                      section?.scrollIntoView({
                        block: 'start',
                        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
                      });
                    }}
                    className="text-left cursor-pointer px-2 py-1.5 rounded-lg text-xs text-on-surface-muted hover:text-primary hover:bg-surface-subtle transition-colors truncate"
                  >
                    {idx + 1}. {sec.title}
                  </button>
                ))}
              </div>
            </nav>
          )}

          <article
            className={`${printPreview ? 'w-full' : 'lg:col-span-9'} print-container bg-surface-card border border-outline rounded-3xl p-6 sm:p-10 shadow-[var(--shadow-elevated)]`}
          >
            <header className="pb-6 border-b border-outline mb-6">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary mb-2">
                <FileText className="w-3.5 h-3.5" />
                Evidence-Backed Project Brief · BriefReady – IntentTwin
              </div>
              {printPreview ? (
                <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-navy tracking-tight">
                  {draftTitle}
                </h1>
              ) : (
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => {
                    setDraftTitle(e.target.value);
                    setDirty(true);
                  }}
                  aria-label="Edit project title"
                  className="w-full font-display font-extrabold text-2xl sm:text-3xl text-navy tracking-tight bg-transparent border border-transparent hover:border-outline focus:border-primary focus:bg-surface rounded-xl px-2 py-1 -mx-2 focus:outline-none"
                />
              )}
              <p className="mt-2 text-xs sm:text-sm text-on-surface-muted">
                Client: {activeProject.senderName} · {activeProject.type} · Version {activeProject.briefVersion || 1}
              </p>
            </header>

            {scopeLines.length > 0 && (
              <div className="mb-6 rounded-2xl border border-outline bg-surface-subtle p-4">
                <h2 className="text-base font-bold text-navy">{scopeHeading}</h2>
                <p className="mt-1 text-xs text-on-surface-muted">{scopeNote}</p>
                <ul className="mt-3 space-y-1.5 text-sm break-words">
                  {scopeLines.map((line, index) => (
                    <li key={activeProject.requirements[index].id}>{line}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-col divide-y divide-outline">
              {draftSections.map((sec, idx) => {
                const prov = PROVENANCE_META[sec.provenance];
                const isDeliverablesSection =
                  Boolean(sec.isChecklist) || /deliverable/i.test(sec.title);
                const itemsWithIds = (sec.checklist || []).map((item, i) => ({
                  ...item,
                  stableId: item.id || `${sec.id}-item-${i}`,
                }));
                const displayItems =
                  checklistSort === 'pending'
                    ? [...itemsWithIds].sort((a, b) => Number(a.checked) - Number(b.checked))
                    : checklistSort === 'completed'
                      ? [...itemsWithIds].sort((a, b) => Number(b.checked) - Number(a.checked))
                      : itemsWithIds;
                const doneCount = itemsWithIds.filter((x) => x.checked).length;

                return (
                  <motion.section
                    key={sec.id}
                    id={`brief-section-${sec.id}`}
                    tabIndex={-1}
                    aria-label={sec.title}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, delay: Math.min(idx * 0.04, 0.28), ease: EASE_OUT_EXPO }}
                    className="py-5 first:pt-0 last:pb-0 scroll-mt-36"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <h2 className="font-display font-bold text-base sm:text-lg text-navy">
                        {idx + 1}. {sec.title}
                      </h2>
                      <div className="flex items-center gap-2">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${prov.badgeClass}`}>
                          {prov.label}
                        </span>
                        {!printPreview && (
                          <button
                            type="button"
                            onClick={() => void handleCopySection(sec)}
                            title="Copy section"
                            className="no-print p-1 rounded-lg hover:bg-surface-subtle text-on-surface-muted hover:text-navy cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {isDeliverablesSection && (
                      <div className="mb-4 flex flex-col gap-2.5">
                        {itemsWithIds.length > 0 && (
                          <>
                            <div className="no-print flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-muted">
                              <span className="tabular-nums">
                                Deliverable progress: <strong className="text-navy">{doneCount} / {itemsWithIds.length}</strong> completed
                                {' · '}Separate from brief readiness.
                              </span>
                              {itemsWithIds.length > 1 && (
                                <label className="inline-flex items-center gap-1.5">
                                  <span>Sort:</span>
                                  <select
                                    value={checklistSort}
                                    onChange={(e) => setChecklistSort(e.target.value as 'default' | 'pending' | 'completed')}
                                    aria-label="Sort deliverables"
                                    className="rounded-lg border border-outline bg-surface px-2 py-1 text-xs font-medium text-navy"
                                  >
                                    <option value="default">Original order</option>
                                    <option value="pending">Pending first</option>
                                    <option value="completed">Completed first</option>
                                  </select>
                                </label>
                              )}
                            </div>

                            <ul className="flex flex-col gap-2.5">
                              {displayItems.map((item) => (
                                <li key={item.stableId}>
                                  <HoloDeliverableCheckbox
                                    id={`${sec.id}-${item.stableId}`}
                                    label={item.text}
                                    checked={item.checked}
                                    readOnly={printPreview}
                                    onToggle={() => void toggleDeliverable(item.stableId, !item.checked)}
                                  />
                                </li>
                              ))}
                            </ul>
                          </>
                        )}

                        {!printPreview && (
                          <div className="no-print flex items-center gap-2 mt-1">
                            <input
                              type="text"
                              value={newDeliverableBySec[sec.id] || ''}
                              onChange={(e) =>
                                setNewDeliverableBySec((prev) => ({ ...prev, [sec.id]: e.target.value }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') void handleAddDeliverable(sec.id);
                              }}
                              placeholder="Add a deliverable item..."
                              className="flex-1 rounded-xl border border-outline bg-surface px-3 py-1.5 text-xs text-navy"
                            />
                            <button
                              type="button"
                              onClick={() => void handleAddDeliverable(sec.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-mint-soft text-on-mint-accent text-xs font-semibold hover:bg-primary hover:text-white cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" /> Add
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {printPreview ? (
                      <div className="text-sm text-navy whitespace-pre-line leading-relaxed">{sec.body}</div>
                    ) : (
                      <textarea
                        rows={Math.max(2, sec.body.split('\n').length)}
                        value={sec.body}
                        onChange={(e) =>
                          commitSections(draftSections.map((s) => (s.id === sec.id ? { ...s, body: e.target.value } : s)))
                        }
                        aria-label={`Edit ${sec.title}`}
                        className="w-full rounded-xl border border-transparent hover:border-outline focus:border-primary focus:bg-surface px-2.5 py-2 -mx-2.5 text-sm text-navy leading-relaxed focus:outline-none resize-y"
                      />
                    )}
                    <div className="mt-1 text-[11px] text-on-surface-muted">{sec.evidence}</div>
                  </motion.section>
                );
              })}
            </div>
          </article>
        </div>
      </div>
    </WorkspaceLayout>
  );
}
