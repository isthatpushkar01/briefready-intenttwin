import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Plus,
  CheckCircle2,
  RotateCcw,
  FileText,
  X,
  ArrowUp,
  ArrowDown,
  Mail,
  Trash2,
  Pencil,
  FolderOpen,
  FilePlus2,
  Mic,
  Volume2,
} from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { ActionButton, EmptyStateIllustration } from '../components/MotionPrimitives';
import { InlineVoiceInput } from '../components/InlineVoiceInput';
import { useApp } from '../context/AppContext';
import { copyTextToClipboard } from '../lib/clipboard';
import { useVoice } from '../context/VoiceContext';
import type { ClarificationPriority } from '../types';

const GROUP_META: Record<ClarificationPriority, { title: string; subtitle: string; badgeClass: string }> = {
  high: {
    title: 'High Priority',
    subtitle: 'Scope-changing decisions that affect architecture, delivery, or core behavior.',
    badgeClass: 'bg-missing-bg text-on-missing-bg',
  },
  medium: {
    title: 'Medium Priority',
    subtitle: 'Planning and implementation decisions.',
    badgeClass: 'bg-unclear-bg text-on-unclear-bg',
  },
  low: {
    title: 'Low Priority',
    subtitle: 'Preferences and copy refinements.',
    badgeClass: 'bg-information-bg text-on-information-bg',
  },
};

export function ClarificationCenterScreen() {
  const {
    activeProject,
    user,
    navigate,
    answerClarification,
    reopenClarification,
    editClarification,
    deleteClarification,
    moveClarification,
    addCustomClarification,
    showToast,
  } = useApp();
  const { openClara, speakTextOnce } = useVoice();

  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [editingTextDraft, setEditingTextDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showMessagePreview, setShowMessagePreview] = useState(false);
  const [newQuestion, setNewQuestion] = useState('');
  const [newReq, setNewReq] = useState('General Scope');
  const [newPriority, setNewPriority] = useState<ClarificationPriority>('high');
  const [newReason, setNewReason] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    setDrafts({});
    setEditingId(null);
    setEditingTextId(null);
    setEditingTextDraft('');
    setConfirmDeleteId(null);
    setShowModal(false);
    setShowMessagePreview(false);
    setBusyId(null);
  }, [activeProject?.id]);

  const clarifications = activeProject?.clarifications || [];
  const isOwner = Boolean(activeProject && user && user.uid === activeProject.ownerId);

  const stats = useMemo(() => {
    const total = clarifications.length;
    const answered = clarifications.filter((q) => q.answered).length;
    const selected = clarifications.filter((q) => q.selected).length;
    return { total, answered, pending: total - answered, selected };
  }, [clarifications]);

  const grouped = useMemo(() => {
    return (['high', 'medium', 'low'] as ClarificationPriority[]).map((p) => ({
      priority: p,
      meta: GROUP_META[p],
      items: clarifications.filter((q) => q.priority === p),
    }));
  }, [clarifications]);

  const clientMessagePreview = useMemo(() => {
    if (!activeProject) return '';
    const pending = clarifications.filter((q) => !q.answered);
    const list = pending.length > 0 ? pending : clarifications;
    return [
      `Hi ${activeProject.senderName.split('(')[0].trim()},`,
      '',
      `Thanks for sharing your request for ${activeProject.name}. To make sure our project brief is accurate before we begin, could you quickly clarify the following?`,
      '',
      ...list.map((q, idx) => `${idx + 1}. ${q.question}`),
      '',
      'Once confirmed, we will lock these decisions into the shared brief.',
      'Best regards,',
    ].join('\n');
  }, [activeProject, clarifications]);

  if (!activeProject) {
    return (
      <WorkspaceLayout breadcrumb="Smart Client Questions">
        <div className="p-12 rounded-3xl bg-surface-card border border-outline text-center max-w-xl mx-auto flex flex-col items-center">
          <EmptyStateIllustration variant="document" />
          <span className="sr-only"><FolderOpen /></span>
          <h1 className="font-display font-bold text-xl text-navy mt-4">No project selected</h1>
          <p className="mt-1.5 text-sm text-on-surface-muted">
            Select or create a project to manage clarification questions and client responses.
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

  const copySingle = async (text: string) => {
    const ok = await copyTextToClipboard(text);
    showToast(
      ok ? 'Copied to clipboard.' : 'Unable to copy automatically. Select and copy manually.',
      ok ? 'success' : 'error'
    );
  };

  const copyQuestions = async (onlySelected: boolean) => {
    const list = onlySelected ? clarifications.filter((q) => q.selected) : clarifications;
    if (list.length === 0) {
      showToast('Select at least one question to copy.', 'info');
      return;
    }
    const text = list
      .map((q, i) => `${i + 1}. [${q.priority.toUpperCase()}] ${q.question}${q.answered ? `\n   Answer: ${q.answer}` : ''}`)
      .join('\n\n');
    const ok = await copyTextToClipboard(text);
    showToast(
      ok
        ? `Copied ${list.length} question${list.length === 1 ? '' : 's'}.`
        : 'Unable to copy automatically. Select and copy manually.',
      ok ? 'success' : 'error'
    );
  };

  const runClarificationAction = async (id: string, action: () => Promise<void>, fallbackError: string) => {
    if (busyId === id) return;
    setBusyId(id);
    try {
      await action();
    } catch (err) {
      showToast(err instanceof Error ? err.message : fallbackError, 'error');
    } finally {
      setBusyId((curr) => (curr === id ? null : curr));
    }
  };

  const handleSaveQuestionText = async (qId: string) => {
    const trimmed = editingTextDraft.trim();
    setEditingTextId(null);
    if (!trimmed) return;
    try {
      await editClarification(qId, { question: trimmed });
      showToast('Question updated.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update question.', 'error');
    }
  };

  const handleCreateCustom = async () => {
    if (!newQuestion.trim()) return;
    try {
      await addCustomClarification({
        question: newQuestion.trim(),
        relatedReq: newReq,
        priority: newPriority,
        reason: newReason.trim() || 'Added to clarify scope expectations before kickoff.',
      });
      setNewQuestion('');
      setNewReason('');
      setShowModal(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to add question.', 'error');
    }
  };

  const handleDelete = async (qId: string) => {
    try {
      await deleteClarification(qId);
      setConfirmDeleteId(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete question.', 'error');
    }
  };

  return (
    <WorkspaceLayout
      breadcrumb="Smart Client Questions"
      headerRight={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('analysis')}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-outline bg-surface-card text-xs font-semibold text-navy hover:bg-surface-subtle cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Evidence
          </button>
          <ActionButton
            onClick={() => navigate('intenttwin')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-navy text-white text-xs font-semibold hover:bg-primary whitespace-nowrap"
          >
            IntentTwin
            <ArrowRight className="w-3.5 h-3.5" />
          </ActionButton>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <div className="text-xs text-on-surface-muted mb-1">
              <span className="tabular-nums font-bold text-unclear">{stats.pending} Pending</span>
              <span className="mx-2">·</span>
              <span>{activeProject.name}</span>
            </div>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-navy tracking-tight">
              Clarification Center
            </h1>
            <p className="mt-1 text-sm text-on-surface-muted max-w-2xl">
              Edit, reorder, record stakeholder answers, or copy a ready-to-send client message preview.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openClara({ mode: 'clarification', greet: true })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-dark shadow-[var(--shadow-glow-teal)] cursor-pointer whitespace-nowrap"
            >
              <Mic className="w-4 h-4" />
              Clarify with Clara
            </button>
            <button
              type="button"
              onClick={() => setShowMessagePreview((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-mint-soft border border-mint-accent text-xs font-semibold text-on-mint-accent hover:border-primary cursor-pointer whitespace-nowrap"
            >
              <Mail className="w-4 h-4" />
              Client Message Preview
            </button>
            {isOwner && (
              <button
                type="button"
                onClick={() => setShowModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-card border border-outline text-xs font-semibold text-navy hover:bg-surface-subtle cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Add Question
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('brief')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-card border border-outline text-xs font-semibold text-navy hover:bg-surface-subtle cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-4 h-4" />
              Brief
            </button>
          </div>
        </div>

        {/* Client Message Preview */}
        {showMessagePreview && (
          <div className="p-5 rounded-3xl bg-surface-card border border-primary/30 shadow-[var(--shadow-soft)] flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-navy">
                Client Email / Message Preview
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void copySingle(clientMessagePreview)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-semibold cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy Message
                </button>
                <button
                  type="button"
                  onClick={() => setShowMessagePreview(false)}
                  className="p-1.5 rounded-lg hover:bg-surface-subtle cursor-pointer"
                  aria-label="Close message preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <pre className="p-4 rounded-2xl bg-surface border border-outline text-xs sm:text-sm font-sans text-navy whitespace-pre-wrap leading-relaxed">
              {clientMessagePreview}
            </pre>
          </div>
        )}

        {/* Toolbar */}
        <div className="p-4 rounded-2xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4 text-xs sm:text-sm tabular-nums">
            <span className="inline-flex items-center gap-1.5 font-semibold text-confirmed">
              <CheckCircle2 className="w-4 h-4" /> {stats.answered} Answered
            </span>
            <span className="text-on-surface-muted font-medium">{stats.pending} Pending</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void copyQuestions(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-subtle hover:bg-outline text-xs font-semibold text-navy cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" /> Copy All Questions
            </button>
            <button
              type="button"
              onClick={() => void copyQuestions(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-outline bg-surface-card text-xs font-semibold text-navy hover:bg-surface-subtle cursor-pointer tabular-nums"
            >
              Copy Selected ({stats.selected})
            </button>
          </div>
        </div>

        {showModal && isOwner && (
          <div className="p-5 rounded-3xl bg-surface-card border border-primary/40 shadow-md flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-navy">Add Custom Question</h2>
              <button type="button" onClick={() => setShowModal(false)} className="p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={2}
              value={newQuestion}
              onChange={(e) => setNewQuestion(e.target.value)}
              placeholder="Write a specific clarification question..."
              className="rounded-xl border border-outline bg-surface px-3.5 py-2 text-sm"
            />
            <div className="grid sm:grid-cols-2 gap-3">
              <select
                value={newReq}
                onChange={(e) => setNewReq(e.target.value)}
                className="rounded-xl border border-outline bg-surface px-3 py-2 text-xs font-medium"
              >
                <option value="General Scope">General Scope</option>
                {activeProject.requirements.map((r) => (
                  <option key={r.id} value={r.title}>{r.title}</option>
                ))}
              </select>
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as ClarificationPriority)}
                className="rounded-xl border border-outline bg-surface px-3 py-2 text-xs font-medium"
              >
                <option value="high">High Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="low">Low Priority</option>
              </select>
            </div>
            <input
              type="text"
              value={newReason}
              onChange={(e) => setNewReason(e.target.value)}
              placeholder="Why clarification matters..."
              className="rounded-xl border border-outline bg-surface px-3.5 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-3 py-1.5 text-xs text-on-surface-muted cursor-pointer">Cancel</button>
              <button type="button" onClick={() => void handleCreateCustom()} className="px-4 py-1.5 rounded-xl bg-navy text-white text-xs font-semibold cursor-pointer">Add Question</button>
            </div>
          </div>
        )}

        {clarifications.length === 0 ? (
          <div className="p-10 rounded-3xl bg-surface-card border border-outline text-center flex flex-col items-center">
            <EmptyStateIllustration variant="checklist" />
            <h2 className="font-display font-bold text-lg text-navy mt-4">No clarification questions yet</h2>
            <p className="mt-1 text-sm text-on-surface-muted">
              Add a question manually to capture open decisions from your client or stakeholder.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {grouped.map(({ priority, meta, items }) => {
              if (items.length === 0) return null;
              return (
                <section key={priority} className="flex flex-col gap-3">
                  <div>
                    <h2 className="font-display font-bold text-lg text-navy">
                      {meta.title} <span className="text-xs font-normal text-on-surface-muted tabular-nums">({items.length})</span>
                    </h2>
                    <p className="text-xs text-on-surface-muted">{meta.subtitle}</p>
                  </div>

                  <div className="flex flex-col gap-3">
                    {items.map((q) => {
                      const isEditingAns = editingId === q.id || !q.answered;
                      const draftValue = drafts[q.id] !== undefined ? drafts[q.id] : q.answer;
                      return (
                        <div key={q.id} className="p-5 rounded-2xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] flex flex-col gap-3">
                          <div className="flex items-start justify-between gap-3">
                            <label className="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
                              {isOwner && (
                                <input
                                  type="checkbox"
                                  checked={Boolean(q.selected)}
                                  disabled={busyId === q.id}
                                  onChange={(e) =>
                                    void runClarificationAction(
                                      q.id,
                                      () => editClarification(q.id, { selected: e.target.checked }),
                                      'Unable to update selection.'
                                    )
                                  }
                                  className="mt-1 rounded border-outline-strong text-primary"
                                />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="text-[11px] text-on-surface-muted mb-1">
                                  Related to: <span className="font-semibold text-navy">{q.relatedReq}</span>
                                </div>
                                {editingTextId === q.id ? (
                                  <input
                                    type="text"
                                    value={editingTextDraft}
                                    autoFocus
                                    onBlur={() => void handleSaveQuestionText(q.id)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') void handleSaveQuestionText(q.id);
                                      if (e.key === 'Escape') setEditingTextId(null);
                                    }}
                                    onChange={(e) => setEditingTextDraft(e.target.value)}
                                    onClick={(e) => e.stopPropagation()}
                                    className="w-full rounded-lg border border-primary bg-surface px-2.5 py-1 text-sm font-semibold text-navy"
                                  />
                                ) : (
                                  <h3 className="font-display font-bold text-sm sm:text-base text-navy leading-snug">
                                    {q.question}
                                  </h3>
                                )}
                              </div>
                            </label>

                            <div className="flex items-center gap-1 shrink-0">
                              {isOwner && (
                                <>
                                  <select
                                    aria-label="Question priority"
                                    value={q.priority}
                                    disabled={busyId === q.id}
                                    onChange={(e) =>
                                      void runClarificationAction(
                                        q.id,
                                        () =>
                                          editClarification(q.id, {
                                            priority: e.target.value as ClarificationPriority,
                                          }),
                                        'Unable to update question priority.'
                                      )
                                    }
                                    className="rounded-lg border border-outline bg-surface text-[11px] py-1 px-1.5"
                                  >
                                    <option value="high">High</option>
                                    <option value="medium">Medium</option>
                                    <option value="low">Low</option>
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingTextId(q.id);
                                      setEditingTextDraft(q.question);
                                    }}
                                    title="Edit question"
                                    className="p-1 rounded-lg hover:bg-surface-subtle text-on-surface-muted cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyId === q.id}
                                    onClick={() =>
                                      void runClarificationAction(
                                        q.id,
                                        () => moveClarification(q.id, -1),
                                        'Unable to reorder question.'
                                      )
                                    }
                                    title="Move up"
                                    className="p-1 rounded-lg hover:bg-surface-subtle text-on-surface-muted cursor-pointer disabled:opacity-40"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyId === q.id}
                                    onClick={() =>
                                      void runClarificationAction(
                                        q.id,
                                        () => moveClarification(q.id, 1),
                                        'Unable to reorder question.'
                                      )
                                    }
                                    title="Move down"
                                    className="p-1 rounded-lg hover:bg-surface-subtle text-on-surface-muted cursor-pointer disabled:opacity-40"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                  {confirmDeleteId === q.id ? (
                                    <div className="flex items-center gap-1 ml-1">
                                      <button
                                        type="button"
                                        onClick={() => void handleDelete(q.id)}
                                        className="px-2 py-1 rounded bg-missing text-white text-[10px] font-semibold cursor-pointer"
                                      >
                                        Delete
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteId(null)}
                                        className="px-2 py-1 rounded bg-surface-subtle text-navy text-[10px] cursor-pointer"
                                      >
                                        No
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(q.id)}
                                      title="Delete question"
                                      className="p-1 rounded-lg hover:bg-missing-bg text-on-surface-muted hover:text-missing cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => void speakTextOnce(q.question)}
                                title="Listen to question"
                                aria-label="Listen to question"
                                className="p-1 rounded-lg hover:bg-mint-soft text-primary cursor-pointer"
                              >
                                <Volume2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void copySingle(q.question)}
                                title="Copy question"
                                className="p-1 rounded-lg hover:bg-surface-subtle text-on-surface-muted cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <span className={`ml-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${q.answered ? 'bg-confirmed-bg text-on-confirmed-bg' : meta.badgeClass}`}>
                                {q.answered ? 'Answered' : meta.title.split(' ')[0]}
                              </span>
                            </div>
                          </div>

                          <p className="text-xs text-on-surface-muted pl-7 leading-relaxed">
                            <strong className="text-navy">Why it matters:</strong> {q.reason}
                          </p>

                          <div className="pl-7">
                            {q.answered && !isEditingAns ? (
                              <div className="p-3.5 rounded-xl bg-confirmed-bg/50 border border-confirmed/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="text-sm text-navy">
                                  <span className="font-semibold text-on-confirmed-bg">Recorded Answer: </span>
                                  {q.answer}
                                </div>
                                <div className="flex items-center gap-3 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDrafts((d) => ({ ...d, [q.id]: q.answer }));
                                      setEditingId(q.id);
                                    }}
                                    className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                                  >
                                    Edit
                                  </button>
                                  {isOwner && (
                                    <button
                                      type="button"
                                      disabled={busyId === q.id}
                                      onClick={() =>
                                        void runClarificationAction(
                                          q.id,
                                          () => reopenClarification(q.id),
                                          'Unable to reopen question.'
                                        )
                                      }
                                      className="inline-flex items-center gap-1 text-xs font-medium text-on-surface-muted hover:text-navy cursor-pointer disabled:opacity-40"
                                    >
                                      <RotateCcw className="w-3 h-3" /> Reopen
                                    </button>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                  type="text"
                                  value={draftValue}
                                  onChange={(e) => setDrafts((d) => ({ ...d, [q.id]: e.target.value }))}
                                  placeholder="Record client response or decision..."
                                  className="flex-1 rounded-xl border border-outline bg-surface px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/35"
                                />
                                <InlineVoiceInput
                                  ownerKey={`clar-${q.id}`}
                                  label="Record Answer"
                                  onTranscript={(text) =>
                                    setDrafts((d) => ({
                                      ...d,
                                      [q.id]: [d[q.id] ?? q.answer, text].filter(Boolean).join(' ').trim(),
                                    }))
                                  }
                                  onError={(msg) => showToast(msg, 'error')}
                                />
                                <button
                                  type="button"
                                  disabled={!draftValue.trim() || busyId === q.id}
                                  onClick={() => {
                                    void runClarificationAction(
                                      q.id,
                                      async () => {
                                        await answerClarification(q.id, draftValue);
                                        setEditingId((curr) => (curr === q.id ? null : curr));
                                      },
                                      'Unable to save answer.'
                                    );
                                  }}
                                  className="px-4 py-2 rounded-xl bg-navy text-white text-xs font-semibold hover:bg-primary disabled:opacity-40 cursor-pointer whitespace-nowrap"
                                >
                                  {busyId === q.id ? 'Saving...' : 'Mark Answered'}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </WorkspaceLayout>
  );
}
