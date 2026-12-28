import { Fragment, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Copy,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Ban,
  ArrowRight,
  GitCompareArrows,
  FileText,
  Info,
  Plus,
  Search,
  ChevronDown,
  ChevronUp,
  Network,
  Trash2,
  FolderOpen,
  FilePlus2,
} from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { ActionButton, EmptyStateIllustration } from '../components/MotionPrimitives';
import { useApp } from '../context/AppContext';
import { copyTextToClipboard } from '../lib/clipboard';
import type { RequirementCategory, RequirementClassification, RequirementItem } from '../types';

const CLASSIFICATION_META: Record<
  RequirementClassification,
  { label: string; badgeClass: string; markClass: string; icon: typeof CheckCircle2 }
> = {
  confirmed: {
    label: 'Confirmed',
    badgeClass: 'bg-confirmed-bg text-on-confirmed-bg',
    markClass: 'bg-confirmed-bg text-on-confirmed-bg border-b-2 border-confirmed',
    icon: CheckCircle2,
  },
  unclear: {
    label: 'Unclear',
    badgeClass: 'bg-unclear-bg text-on-unclear-bg',
    markClass: 'bg-unclear-bg text-on-unclear-bg border-b-2 border-unclear',
    icon: AlertTriangle,
  },
  missing: {
    label: 'Missing',
    badgeClass: 'bg-missing-bg text-on-missing-bg',
    markClass: 'bg-missing-bg text-on-missing-bg border-b-2 border-missing',
    icon: HelpCircle,
  },
  excluded: {
    label: 'Excluded',
    badgeClass: 'bg-surface-subtle text-on-surface-muted',
    markClass: 'bg-surface-subtle text-navy border-b-2 border-outline-strong',
    icon: Ban,
  },
};

function renderHighlightedMessage(
  text: string,
  requirements: RequirementItem[],
  selectedReqId: string | null,
  onSelect: (id: string) => void
): ReactNode {
  const quotes = requirements
    .filter((r) => r.classification !== 'missing' && r.quote && r.quote.trim().length > 2)
    .map((r) => {
      const idx = text.toLowerCase().indexOf(r.quote.toLowerCase());
      return idx >= 0 ? { req: r, start: idx, end: idx + r.quote.length } : null;
    })
    .filter((x): x is { req: RequirementItem; start: number; end: number } => Boolean(x))
    .sort((a, b) => a.start - b.start);

  const nonOverlapping: typeof quotes = [];
  let cursor = 0;
  for (const item of quotes) {
    if (item.start >= cursor) {
      nonOverlapping.push(item);
      cursor = item.end;
    }
  }

  if (nonOverlapping.length === 0) {
    return <span className="whitespace-pre-line">{text}</span>;
  }

  const parts: ReactNode[] = [];
  let pos = 0;
  for (const item of nonOverlapping) {
    if (item.start > pos) {
      parts.push(<Fragment key={`t-${pos}`}>{text.slice(pos, item.start)}</Fragment>);
    }
    const meta = CLASSIFICATION_META[item.req.classification];
    const isSelected = selectedReqId === item.req.id;
    parts.push(
      <mark
        key={`m-${item.req.id}`}
        id={`evidence-mark-${item.req.id}`}
        onClick={() => onSelect(item.req.id)}
        className={`px-1 py-0.5 rounded-sm cursor-pointer transition-all scroll-mt-28 ${meta.markClass} ${
          isSelected
            ? 'ring-2 ring-primary ring-offset-2 font-semibold shadow-xs br-evidence-flash'
            : 'hover:opacity-95'
        }`}
      >
        {text.slice(item.start, item.end)}
      </mark>
    );
    pos = item.end;
  }
  if (pos < text.length) {
    parts.push(<Fragment key="t-end">{text.slice(pos)}</Fragment>);
  }
  return <div className="whitespace-pre-line leading-7 text-sm text-navy">{parts}</div>;
}

export function RequirementAnalysisScreen() {
  const {
    activeProject,
    user,
    navigate,
    updateRequirementClassification,
    updateRequirementText,
    addCustomRequirement,
    deleteRequirement,
    showToast,
  } = useApp();

  const [filterClass, setFilterClass] = useState<'all' | RequirementClassification>('all');
  const [filterCategory, setFilterCategory] = useState<'all' | RequirementCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedReqId, setSelectedReqId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<RequirementCategory>('Features');
  const [newClass, setNewClass] = useState<RequirementClassification>('confirmed');
  const [newExplanation, setNewExplanation] = useState('');

  useEffect(() => {
    setSelectedReqId(activeProject?.requirements[0]?.id || null);
    setNoteDrafts({});
    setConfirmDeleteId(null);
    setExpandedIds({});
    setShowAddForm(false);
  }, [activeProject?.id]);

  // Smoothly scroll the matched verbatim quotation into view on requirement selection
  const selectRequirementAndScroll = (reqId: string) => {
    setSelectedReqId(reqId);
    window.requestAnimationFrame(() => {
      const el = document.getElementById(`evidence-mark-${reqId}`);
      if (el) {
        const reduced =
          document.documentElement.getAttribute('data-reduced-motion') === 'true' ||
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
      }
    });
  };

  const requirements = activeProject?.requirements || [];
  const isOwner = Boolean(activeProject && user && user.uid === activeProject.ownerId);

  const counts = useMemo(
    () => ({
      all: requirements.length,
      confirmed: requirements.filter((r) => r.classification === 'confirmed').length,
      unclear: requirements.filter((r) => r.classification === 'unclear').length,
      missing: requirements.filter((r) => r.classification === 'missing').length,
      excluded: requirements.filter((r) => r.classification === 'excluded').length,
    }),
    [requirements]
  );

  const filteredReqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requirements.filter((r) => {
      if (filterClass !== 'all' && r.classification !== filterClass) return false;
      if (filterCategory !== 'all' && r.category !== filterCategory) return false;
      if (
        q &&
        !r.title.toLowerCase().includes(q) &&
        !r.explanation.toLowerCase().includes(q) &&
        !r.quote.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [requirements, filterClass, filterCategory, searchQuery]);

  if (!activeProject) {
    return (
      <WorkspaceLayout breadcrumb="Evidence Workspace">
        <div className="p-12 rounded-3xl bg-surface-card border border-outline text-center max-w-xl mx-auto flex flex-col items-center">
          <EmptyStateIllustration variant="document" />
          <span className="sr-only"><FolderOpen /></span>
          <h1 className="font-display font-bold text-xl text-navy mt-4">No project selected</h1>
          <p className="mt-1.5 text-sm text-on-surface-muted">
            Analyze a client request to inspect verified quotes and extracted requirements.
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

  const selectedReq = requirements.find((r) => r.id === selectedReqId);

  const handleCopyRequirements = async () => {
    const text = requirements
      .map(
        (r) =>
          `[${r.classification.toUpperCase()}] ${r.title} (${r.category})\n${
            r.classification !== 'missing' && r.quote ? `Evidence: "${r.quote}"\n` : 'Evidence: None provided\n'
          }${r.explanation}`
      )
      .join('\n\n');
    const ok = await copyTextToClipboard(text);
    showToast(
      ok ? 'Requirements copied to clipboard.' : 'Unable to copy automatically. Select and copy manually.',
      ok ? 'success' : 'error'
    );
  };

  const handleSaveNote = async (reqId: string) => {
    const val = noteDrafts[reqId];
    if (val === undefined) return;
    try {
      await updateRequirementText(reqId, { explanation: val, needsReview: false });
      showToast('Interpretation note saved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save note.', 'error');
    }
  };

  const handleAddRequirement = async () => {
    if (!newTitle.trim()) return;
    try {
      await addCustomRequirement({
        title: newTitle.trim(),
        category: newCategory,
        classification: newClass,
        quote: '',
        evidenceContext: 'Manually added during requirement review.',
        explanation: newExplanation.trim() || 'Added by project owner.',
      });
      setNewTitle('');
      setNewExplanation('');
      setShowAddForm(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to add requirement.', 'error');
    }
  };

  const handleDeleteReq = async (reqId: string) => {
    try {
      await deleteRequirement(reqId);
      setConfirmDeleteId(null);
      if (selectedReqId === reqId) setSelectedReqId(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete requirement.', 'error');
    }
  };

  return (
    <WorkspaceLayout
      breadcrumb="Evidence Workspace"
      headerRight={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('requirement-map')}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-outline bg-surface-card text-xs font-semibold text-navy hover:border-primary/40 cursor-pointer whitespace-nowrap"
          >
            <Network className="w-3.5 h-3.5 text-primary" />
            Map View
          </button>
          <ActionButton
            onClick={() => navigate('brief')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-navy text-white text-xs font-semibold hover:bg-primary whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            Draft Brief
          </ActionButton>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <div className="text-xs text-on-surface-muted mb-1">
              Interactive Evidence · {activeProject.type} · {activeProject.updatedLabel}
            </div>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-navy tracking-tight">
              {activeProject.name}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyRequirements()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-card border border-outline text-xs font-semibold text-navy hover:bg-surface-subtle cursor-pointer whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy All
            </button>
            <button
              type="button"
              onClick={() => navigate('clarification')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-card border border-outline text-xs font-semibold text-navy hover:border-primary/40 cursor-pointer whitespace-nowrap"
            >
              Clarification Questions
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => navigate('intenttwin')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-mint-soft border border-mint-accent text-xs font-semibold text-on-mint-accent hover:border-primary cursor-pointer whitespace-nowrap"
            >
              <GitCompareArrows className="w-3.5 h-3.5" />
              Open IntentTwin
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="p-4 sm:p-5 rounded-2xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="font-display font-bold text-sm text-navy">
              {counts.all} items extracted · Verified quotes only
            </div>
            <div className="text-xs text-on-surface-muted mt-0.5">
              Missing decisions never show fabricated quotations — select any card to inspect its source evidence.
            </div>
          </div>
          <div className="grid grid-cols-4 gap-4 sm:gap-6 shrink-0 tabular-nums">
            <div>
              <div className="text-[11px] text-confirmed font-semibold">Confirmed</div>
              <div className="font-display font-extrabold text-xl text-navy">{counts.confirmed}</div>
            </div>
            <div>
              <div className="text-[11px] text-unclear font-semibold">Unclear</div>
              <div className="font-display font-extrabold text-xl text-navy">{counts.unclear}</div>
            </div>
            <div>
              <div className="text-[11px] text-missing font-semibold">Missing</div>
              <div className="font-display font-extrabold text-xl text-navy">{counts.missing}</div>
            </div>
            <div>
              <div className="text-[11px] text-on-surface-muted font-semibold">Excluded</div>
              <div className="font-display font-extrabold text-xl text-navy">{counts.excluded}</div>
            </div>
          </div>
        </div>

        {/* Split Evidence Workspace */}
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: Original Client Request */}
          <section className="lg:col-span-5 lg:sticky lg:top-22 p-5 sm:p-6 rounded-3xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-outline">
              <div>
                <h2 className="font-display font-bold text-base text-navy">Original Client Request</h2>
                <p className="text-xs text-on-surface-muted mt-0.5">From: {activeProject.senderName}</p>
              </div>
              <span className="text-[11px] font-semibold text-primary">Source Text</span>
            </div>

            {renderHighlightedMessage(
              activeProject.clientMessage,
              requirements,
              selectedReqId,
              setSelectedReqId
            )}

            {selectedReq && (selectedReq.classification === 'missing' || !selectedReq.quote) && (
              <div className="p-3.5 rounded-xl bg-missing-bg/65 border border-missing/25 text-on-missing-bg flex items-start gap-2 text-xs">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  <strong>Missing / Unquoted item:</strong> No exact source quotation exists in the client’s original
                  message.
                </span>
              </div>
            )}

            <div className="pt-3 border-t border-outline flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-on-surface-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-confirmed-bg border border-confirmed" /> Confirmed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-unclear-bg border border-unclear" /> Unclear
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-surface-subtle border border-outline-strong" /> Excluded
              </span>
            </div>
          </section>

          {/* RIGHT: Structured Requirement Cards */}
          <section className="lg:col-span-7 flex flex-col gap-4">
            <div className="p-4 rounded-2xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="w-3.5 h-3.5 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search requirements or quotes..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-outline bg-surface text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <select
                  aria-label="Filter by category"
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value as 'all' | RequirementCategory)}
                  className="rounded-xl border border-outline bg-surface text-xs font-medium py-1.5 px-2.5"
                >
                  <option value="all">All Categories</option>
                  <option value="Deliverables">Deliverables</option>
                  <option value="Features">Features</option>
                  <option value="Design">Design</option>
                  <option value="Deadline">Deadline</option>
                  <option value="Content">Content</option>
                  <option value="Responsibilities">Responsibilities</option>
                  <option value="Constraints">Constraints</option>
                  <option value="Acceptance Criteria">Acceptance Criteria</option>
                </select>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => setShowAddForm((v) => !v)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-mint-soft hover:bg-primary hover:text-white text-xs font-semibold text-on-mint-accent transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(['all', 'confirmed', 'unclear', 'missing', 'excluded'] as const).map((key) => {
                  const active = filterClass === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFilterClass(key)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                        active ? 'bg-navy text-white' : 'bg-surface-subtle text-on-surface-muted hover:text-navy'
                      }`}
                    >
                      {key === 'all' ? 'All' : CLASSIFICATION_META[key].label} ({counts[key]})
                    </button>
                  );
                })}
              </div>

              <AnimatePresence>
                {showAddForm && isOwner && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="pt-3 border-t border-outline grid sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        placeholder="Requirement title..."
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        className="rounded-xl border border-outline bg-surface px-3 py-2 text-sm sm:col-span-2"
                      />
                      <select
                        value={newCategory}
                        onChange={(e) => setNewCategory(e.target.value as RequirementCategory)}
                        className="rounded-xl border border-outline bg-surface px-3 py-2 text-xs"
                      >
                        <option value="Deliverables">Deliverables</option>
                        <option value="Features">Features</option>
                        <option value="Design">Design</option>
                        <option value="Deadline">Deadline</option>
                        <option value="Content">Content</option>
                        <option value="Responsibilities">Responsibilities</option>
                        <option value="Constraints">Constraints</option>
                        <option value="Acceptance Criteria">Acceptance Criteria</option>
                      </select>
                      <select
                        value={newClass}
                        onChange={(e) => setNewClass(e.target.value as RequirementClassification)}
                        className="rounded-xl border border-outline bg-surface px-3 py-2 text-xs"
                      >
                        <option value="confirmed">Confirmed</option>
                        <option value="unclear">Unclear</option>
                        <option value="missing">Missing</option>
                        <option value="excluded">Excluded</option>
                      </select>
                      <input
                        type="text"
                        placeholder="Interpretation or notes..."
                        value={newExplanation}
                        onChange={(e) => setNewExplanation(e.target.value)}
                        className="rounded-xl border border-outline bg-surface px-3 py-2 text-sm sm:col-span-2"
                      />
                      <div className="sm:col-span-2 flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowAddForm(false)}
                          className="px-3 py-1.5 rounded-lg text-xs text-on-surface-muted hover:bg-surface-subtle cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleAddRequirement()}
                          className="px-3.5 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold cursor-pointer"
                        >
                          Add Requirement
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Cards */}
            {filteredReqs.length === 0 ? (
              <div className="p-8 rounded-2xl bg-surface-card border border-outline text-center text-sm text-on-surface-muted">
                No requirements match your current filter.
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {filteredReqs.map((req) => {
                  const meta = CLASSIFICATION_META[req.classification];
                  const Icon = meta.icon;
                  const isSelected = selectedReqId === req.id;
                  const expanded = Boolean(expandedIds[req.id]);
                  const draftNote = noteDrafts[req.id] ?? req.explanation;
                  return (
                    <div
                      key={req.id}
                      onClick={() => selectRequirementAndScroll(req.id)}
                      className={`p-4 sm:p-5 rounded-2xl bg-surface-card border transition-all cursor-pointer ${
                        isSelected
                          ? 'border-primary ring-2 ring-primary/20 shadow-[var(--shadow-soft)] opacity-100'
                          : selectedReqId
                            ? 'border-outline opacity-85 hover:opacity-100 hover:border-outline-strong'
                            : 'border-outline hover:border-outline-strong'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-on-surface-muted mb-0.5">
                            <span>{req.category}</span>
                            {req.needsReview && (
                              <span className="px-1.5 py-0.5 rounded bg-unclear-bg text-on-unclear-bg font-semibold">
                                Needs Human Review
                              </span>
                            )}
                          </div>
                          <h3 className="font-display font-bold text-base text-navy">{req.title}</h3>
                        </div>

                        <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${meta.badgeClass}`}>
                            <Icon className="w-3.5 h-3.5" />
                            {meta.label}
                          </span>
                          {isOwner && (
                            <select
                              aria-label={`Change classification for ${req.title}`}
                              value={req.classification}
                              onChange={(e) =>
                                void updateRequirementClassification(req.id, e.target.value as RequirementClassification)
                              }
                              className="rounded-lg border border-outline bg-surface text-[11px] font-medium py-1 px-2 cursor-pointer"
                            >
                              <option value="confirmed">Confirmed</option>
                              <option value="unclear">Unclear</option>
                              <option value="missing">Missing</option>
                              <option value="excluded">Excluded</option>
                            </select>
                          )}
                          <button
                            type="button"
                            onClick={() => setExpandedIds((prev) => ({ ...prev, [req.id]: !prev[req.id] }))}
                            aria-label={expanded ? 'Collapse details' : 'Expand details'}
                            className="p-1 rounded-lg hover:bg-surface-subtle text-on-surface-muted cursor-pointer"
                          >
                            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      {req.classification !== 'missing' && req.quote ? (
                        <div className="mt-3 p-2.5 rounded-xl bg-surface border border-outline text-xs text-navy leading-relaxed">
                          <span className="font-semibold text-on-surface-muted">Verified quote: </span>“{req.quote}”
                        </div>
                      ) : (
                        <div className="mt-2.5 text-xs text-on-missing-bg font-medium">
                          No exact quotation found in the original client message.
                        </div>
                      )}

                      <p className="mt-2.5 text-xs sm:text-sm text-on-surface-muted leading-relaxed">
                        {req.explanation}
                      </p>

                      <AnimatePresence>
                        {expanded && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            onClick={(e) => e.stopPropagation()}
                            className="overflow-hidden"
                          >
                            <div className="mt-3 pt-3 border-t border-outline flex flex-col gap-2">
                              {isOwner && (
                                <>
                                  <label className="text-[11px] font-semibold text-navy">
                                    Edit interpretation note
                                  </label>
                                  <textarea
                                    rows={2}
                                    value={draftNote}
                                    onChange={(e) =>
                                      setNoteDrafts((prev) => ({ ...prev, [req.id]: e.target.value }))
                                    }
                                    className="w-full rounded-xl border border-outline bg-surface px-3 py-2 text-xs text-navy focus:outline-none focus:ring-2 focus:ring-primary/30"
                                  />
                                </>
                              )}
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                {isOwner ? (
                                  <div className="flex items-center gap-2">
                                    {confirmDeleteId === req.id ? (
                                      <>
                                        <span className="text-missing font-semibold">Delete?</span>
                                        <button
                                          type="button"
                                          onClick={() => void handleDeleteReq(req.id)}
                                          className="px-2.5 py-1 rounded-lg bg-missing text-white font-semibold cursor-pointer"
                                        >
                                          Confirm
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteId(null)}
                                          className="px-2.5 py-1 rounded-lg bg-surface-subtle text-navy font-semibold cursor-pointer"
                                        >
                                          Cancel
                                        </button>
                                      </>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteId(req.id)}
                                        className="inline-flex items-center gap-1 text-on-surface-muted hover:text-missing cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        Delete
                                      </button>
                                    )}
                                  </div>
                                ) : (
                                  <span />
                                )}
                                <div className="flex items-center gap-3">
                                  {isOwner && (
                                    <button
                                      type="button"
                                      onClick={() => void handleSaveNote(req.id)}
                                      className="px-3 py-1.5 rounded-lg bg-navy text-white font-semibold hover:bg-primary cursor-pointer"
                                    >
                                      Save Note
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => navigate('clarification')}
                                    className="font-semibold text-primary hover:underline cursor-pointer"
                                  >
                                    Ask client question →
                                  </button>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </WorkspaceLayout>
  );
}
