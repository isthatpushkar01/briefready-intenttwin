import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Plus,
  CheckCircle2,
  RotateCcw,
  FileText,
  X,
} from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { useApp } from '../context/AppContext';
import type { ClarificationPriority } from '../types';

const GROUP_META: Record<
  ClarificationPriority,
  { title: string; subtitle: string; badgeClass: string }
> = {
  high: {
    title: 'High Priority',
    subtitle: 'Decisions that significantly affect project scope, delivery, or behavior.',
    badgeClass: 'bg-missing-bg text-on-missing-bg',
  },
  medium: {
    title: 'Medium Priority',
    subtitle: 'Important implementation and content decisions.',
    badgeClass: 'bg-unclear-bg text-on-unclear-bg',
  },
  low: {
    title: 'Low Priority',
    subtitle: 'Secondary preferences and refinements.',
    badgeClass: 'bg-information-bg text-on-information-bg',
  },
};

export function ClarificationCenterScreen() {
  const {
    activeProject,
    navigate,
    answerClarification,
    reopenClarification,
    toggleClarificationSelect,
    addCustomClarification,
    showToast,
  } = useApp();

  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [newQuestion, setNewQuestion] = useState('');
  const [newReq, setNewReq] = useState(activeProject.requirements[0]?.title || 'General Scope');
  const [newPriority, setNewPriority] = useState<ClarificationPriority>('high');
  const [newReason, setNewReason] = useState('');

  const stats = useMemo(() => {
    const total = activeProject.clarifications.length;
    const answered = activeProject.clarifications.filter((q) => q.answered).length;
    const selected = activeProject.clarifications.filter((q) => q.selected).length;
    return { total, answered, pending: total - answered, selected };
  }, [activeProject.clarifications]);

  const grouped = useMemo(() => {
    return (['high', 'medium', 'low'] as ClarificationPriority[]).map((p) => ({
      priority: p,
      meta: GROUP_META[p],
      items: activeProject.clarifications.filter((q) => q.priority === p),
    }));
  }, [activeProject.clarifications]);

  const copyQuestions = async (onlySelected: boolean) => {
    const list = onlySelected
      ? activeProject.clarifications.filter((q) => q.selected)
      : activeProject.clarifications;
    if (list.length === 0) {
      showToast('Select at least one question to copy.', 'info');
      return;
    }
    const text = list
      .map(
        (q, i) =>
          `${i + 1}. [${q.priority.toUpperCase()}] ${q.question}\n   Related: ${q.relatedReq}${
            q.answered ? `\n   Answer: ${q.answer}` : ''
          }`
      )
      .join('\n\n');
    await navigator.clipboard?.writeText(text).catch(() => {});
    showToast(`Copied ${list.length} clarification question${list.length === 1 ? '' : 's'}.`);
  };

  const handleCreateCustom = () => {
    if (!newQuestion.trim()) return;
    addCustomClarification({
      question: newQuestion.trim(),
      relatedReq: newReq,
      priority: newPriority,
      reason: newReason.trim() || 'Added to clarify scope expectations before kickoff.',
    });
    setNewQuestion('');
    setNewReason('');
    setShowModal(false);
  };

  return (
    <WorkspaceLayout
      breadcrumb="Clarification Center"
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
            onClick={() => navigate('intenttwin')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-teal cursor-pointer whitespace-nowrap"
          >
            Continue to IntentTwin
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-6 br-fade-up">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <div className="text-xs text-on-surface-muted mb-1">
              <span className="tabular-nums font-semibold text-unclear">{stats.pending} Pending Clarifications</span>
              <span className="mx-2">·</span>
              <span>{activeProject.name}</span>
            </div>
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-on-surface tracking-tight">
              Clarification Center
            </h1>
            <p className="mt-1 text-sm text-on-surface-muted max-w-2xl">
              Structured questions targeting real ambiguities and missing decisions from the client request, grouped by
              scope impact.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-card border border-outline text-xs font-semibold text-on-surface hover:bg-surface-subtle cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Add Custom Question
            </button>
            <button
              type="button"
              onClick={() => navigate('brief')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-mint-tint border border-mint-accent text-xs font-semibold text-on-mint-accent hover:border-primary cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-4 h-4" />
              Generate Brief
            </button>
          </div>
        </div>

        {/* Utility Toolbar */}
        <div className="p-4 rounded-2xl bg-surface-card border border-outline flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4 text-xs sm:text-sm tabular-nums">
            <span className="inline-flex items-center gap-1.5 font-semibold text-on-confirmed-bg">
              <CheckCircle2 className="w-4 h-4 text-confirmed" />
              {stats.answered} Answered
            </span>
            <span className="text-on-surface-muted font-medium">{stats.pending} Pending</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void copyQuestions(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-subtle hover:bg-outline text-xs font-semibold text-on-surface cursor-pointer whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy All Questions
            </button>
            <button
              type="button"
              onClick={() => void copyQuestions(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-outline bg-surface-card hover:bg-surface-subtle text-xs font-semibold text-on-surface cursor-pointer whitespace-nowrap tabular-nums"
            >
              Copy Selected ({stats.selected})
            </button>
          </div>
        </div>

        {/* Add Custom Question Inline Panel */}
        {showModal && (
          <div className="p-5 rounded-2xl bg-surface-card border border-primary/40 shadow-sm flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-on-surface">
                Add Custom Clarification Question
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1 rounded-lg hover:bg-surface-subtle cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-on-surface mb-1">Question Text</label>
              <textarea
                rows={2}
                value={newQuestion}
                onChange={(e) => setNewQuestion(e.target.value)}
                placeholder="Ask a specific question about scope, rules, or edge cases..."
                className="w-full rounded-xl border border-outline bg-surface px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-teal"
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-on-surface mb-1">Related Requirement</label>
                <select
                  value={newReq}
                  onChange={(e) => setNewReq(e.target.value)}
                  className="w-full rounded-xl border border-outline bg-surface px-3 py-2 text-xs font-medium"
                >
                  <option value="General Scope">General Scope</option>
                  {activeProject.requirements.map((r) => (
                    <option key={r.id} value={r.title}>
                      {r.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-on-surface mb-1">Priority Level</label>
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value as ClarificationPriority)}
                  className="w-full rounded-xl border border-outline bg-surface px-3 py-2 text-xs font-medium"
                >
                  <option value="high">High Priority (Scope / Delivery / Behavior)</option>
                  <option value="medium">Medium Priority (Implementation / Content)</option>
                  <option value="low">Low Priority (Secondary Preferences)</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-on-surface mb-1">
                Reason Clarification Is Necessary
              </label>
              <input
                type="text"
                value={newReason}
                onChange={(e) => setNewReason(e.target.value)}
                placeholder="Explain why leaving this unanswered creates risk..."
                className="w-full rounded-xl border border-outline bg-surface px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-teal"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-on-surface-muted hover:bg-surface-subtle cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateCustom}
                className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-teal cursor-pointer"
              >
                Add Question
              </button>
            </div>
          </div>
        )}

        {/* Grouped Questions */}
        <div className="flex flex-col gap-6">
          {grouped.map(({ priority, meta, items }) => {
            if (items.length === 0) return null;
            return (
              <section key={priority} className="flex flex-col gap-3">
                <div>
                  <h2 className="font-display font-bold text-lg text-on-surface flex items-center gap-2">
                    <span>{meta.title}</span>
                    <span className="text-xs font-normal text-on-surface-muted tabular-nums">
                      ({items.length})
                    </span>
                  </h2>
                  <p className="text-xs text-on-surface-muted">{meta.subtitle}</p>
                </div>

                <div className="flex flex-col gap-3">
                  {items.map((q) => {
                    const isEditing = editingId === q.id || !q.answered;
                    const draftValue = drafts[q.id] !== undefined ? drafts[q.id] : q.answer;
                    return (
                      <div
                        key={q.id}
                        className="p-5 rounded-2xl bg-surface-card border border-outline flex flex-col gap-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <label className="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
                            <input
                              type="checkbox"
                              checked={Boolean(q.selected)}
                              onChange={() => toggleClarificationSelect(q.id)}
                              className="mt-1 rounded border-outline-strong text-primary focus:ring-primary-teal"
                            />
                            <div className="min-w-0">
                              <div className="text-[11px] text-on-surface-muted mb-1">
                                Related to: <span className="font-medium text-on-surface">{q.relatedReq}</span>
                              </div>
                              <h3 className="font-display font-semibold text-sm sm:text-base text-on-surface leading-snug">
                                {q.question}
                              </h3>
                            </div>
                          </label>
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${q.answered ? 'bg-confirmed-bg text-on-confirmed-bg' : meta.badgeClass}`}>
                            {q.answered ? 'Answered' : meta.title.split(' ')[0]}
                          </span>
                        </div>

                        <p className="text-xs text-on-surface-muted pl-7 leading-relaxed">
                          <strong className="text-on-surface">Why this matters:</strong> {q.reason}
                        </p>

                        <div className="pl-7">
                          {q.answered && !isEditing ? (
                            <div className="p-3.5 rounded-xl bg-confirmed-bg/50 border border-confirmed/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="text-sm text-on-surface">
                                <span className="font-semibold text-on-confirmed-bg">Recorded Answer: </span>
                                {q.answer}
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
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
                                <button
                                  type="button"
                                  onClick={() => reopenClarification(q.id)}
                                  className="inline-flex items-center gap-1 text-xs font-medium text-on-surface-muted hover:text-on-surface cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  Reopen
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-col sm:flex-row gap-2">
                              <input
                                type="text"
                                value={draftValue}
                                onChange={(e) => setDrafts((d) => ({ ...d, [q.id]: e.target.value }))}
                                placeholder="Record stakeholder response or decision..."
                                className="flex-1 rounded-xl border border-outline bg-surface px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-teal"
                              />
                              <button
                                type="button"
                                disabled={!draftValue.trim()}
                                onClick={() => {
                                  answerClarification(q.id, draftValue);
                                  setEditingId(null);
                                }}
                                className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-teal disabled:opacity-40 cursor-pointer whitespace-nowrap"
                              >
                                Save Answer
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
      </div>
    </WorkspaceLayout>
  );
}
