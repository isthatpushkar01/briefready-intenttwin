import { useState } from 'react';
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
} from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { useApp } from '../context/AppContext';
import type { BriefProvenance, BriefSection } from '../types';

const PROVENANCE_META: Record<BriefProvenance, { label: string; badgeClass: string }> = {
  confirmed: { label: 'Original Confirmed', badgeClass: 'bg-confirmed-bg text-on-confirmed-bg' },
  approved: { label: 'Mutually Approved', badgeClass: 'bg-mint-accent text-on-mint-accent' },
  user: { label: 'User-Added', badgeClass: 'bg-information-bg text-on-information-bg' },
  tbc: { label: 'To be confirmed', badgeClass: 'bg-unclear-bg text-on-unclear-bg' },
};

export function EditableBriefScreen() {
  const { activeProject, updateBriefSections, navigate, showToast } = useApp();
  const [undoStack, setUndoStack] = useState<BriefSection[][]>([]);
  const [redoStack, setRedoStack] = useState<BriefSection[][]>([]);
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [printPreview, setPrintPreview] = useState(false);
  const [showAddSection, setShowAddSection] = useState(false);
  const [newSecTitle, setNewSecTitle] = useState('');
  const [newSecBody, setNewSecBody] = useState('');
  const [newSecProv, setNewSecProv] = useState<BriefProvenance>('user');

  const sections = activeProject.briefSections;

  const commitSections = (next: BriefSection[]) => {
    setUndoStack((s) => [...s.slice(-20), sections]);
    setRedoStack([]);
    setSaveState('saving');
    updateBriefSections(next);
    window.setTimeout(() => setSaveState('saved'), 400);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [sections, ...r]);
    setUndoStack((u) => u.slice(0, -1));
    updateBriefSections(prev);
    showToast('Change undone.', 'info');
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[0];
    setUndoStack((u) => [...u, sections]);
    setRedoStack((r) => r.slice(1));
    updateBriefSections(next);
    showToast('Change redone.', 'info');
  };

  const handleBodyChange = (id: string, body: string) => {
    commitSections(sections.map((s) => (s.id === id ? { ...s, body } : s)));
  };

  const handleChecklistToggle = (secId: string, itemIdx: number) => {
    commitSections(
      sections.map((s) => {
        if (s.id !== secId || !s.checklist) return s;
        return {
          ...s,
          checklist: s.checklist.map((item, idx) =>
            idx === itemIdx ? { ...item, checked: !item.checked } : item
          ),
        };
      })
    );
  };

  const handleAddSection = () => {
    if (!newSecTitle.trim()) return;
    commitSections([
      ...sections,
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

  const buildMarkdown = () => {
    const header = `# ${activeProject.name}\nPrepared with BriefReady – IntentTwin · ${activeProject.type}\nClient: ${activeProject.senderName}\n\n`;
    const body = sections
      .map((s) => {
        const prov = PROVENANCE_META[s.provenance].label;
        const checklist = s.checklist
          ? '\n' + s.checklist.map((c) => `- [${c.checked ? 'x' : ' '}] ${c.text}`).join('\n')
          : '';
        return `## ${s.title} (${prov})\n${s.body}${checklist}\n\n_${s.evidence}_`;
      })
      .join('\n\n---\n\n');
    return header + body;
  };

  const handleCopyBrief = async () => {
    await navigator.clipboard?.writeText(buildMarkdown()).catch(() => {});
    showToast('Entire project brief copied as Markdown.');
  };

  const handleCopyChecklist = async () => {
    const lines: string[] = [];
    for (const s of sections) {
      if (s.checklist) {
        for (const c of s.checklist) {
          lines.push(`- [${c.checked ? 'x' : ' '}] ${c.text}`);
        }
      }
    }
    const text = lines.length > 0 ? lines.join('\n') : sections.map((s) => `- [ ] ${s.title}`).join('\n');
    await navigator.clipboard?.writeText(text).catch(() => {});
    showToast('Deliverable checklist copied.');
  };

  const handleDownloadMarkdown = () => {
    const blob = new Blob([buildMarkdown()], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Project brief downloaded (.md).');
  };

  return (
    <WorkspaceLayout
      breadcrumb="Editable Project Brief"
      headerRight={
        <div className="flex items-center gap-2 no-print">
          <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-on-confirmed-bg">
            <CheckCircle2 className="w-3.5 h-3.5 text-confirmed" />
            {saveState === 'saving' ? 'Saving...' : 'All changes saved'}
          </span>
          <button
            type="button"
            onClick={() => navigate('readiness')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-outline bg-surface-card text-xs font-semibold text-on-surface hover:bg-surface-subtle cursor-pointer whitespace-nowrap"
          >
            <Gauge className="w-3.5 h-3.5" />
            Readiness
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-teal cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Download PDF
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-5 br-fade-up">
        {/* Toolbar */}
        <div className="no-print p-4 rounded-2xl bg-surface-card border border-outline flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={undoStack.length === 0}
              onClick={handleUndo}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-outline text-xs font-medium hover:bg-surface-subtle disabled:opacity-40 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" /> Undo
            </button>
            <button
              type="button"
              disabled={redoStack.length === 0}
              onClick={handleRedo}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-outline text-xs font-medium hover:bg-surface-subtle disabled:opacity-40 cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" /> Redo
            </button>
            <button
              type="button"
              onClick={() => setShowAddSection((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-surface-subtle hover:bg-mint-accent/70 text-xs font-semibold text-on-surface cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Section
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyBrief()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-outline text-xs font-medium hover:bg-surface-subtle cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" /> Copy Entire Brief
            </button>
            <button
              type="button"
              onClick={() => void handleCopyChecklist()}
              className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-outline text-xs font-medium hover:bg-surface-subtle cursor-pointer"
            >
              Copy Checklist
            </button>
            <button
              type="button"
              onClick={() => setPrintPreview((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                printPreview
                  ? 'bg-primary text-on-primary border-primary'
                  : 'border-outline hover:bg-surface-subtle text-on-surface'
              }`}
            >
              {printPreview ? 'Exit Preview' : 'Print Preview'}
            </button>
            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-outline text-xs font-medium hover:bg-surface-subtle cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> .md
            </button>
          </div>
        </div>

        {/* Provenance Key */}
        <div className="no-print flex flex-wrap items-center gap-3 text-xs text-on-surface-muted px-1">
          <span className="font-semibold text-on-surface">Provenance Key:</span>
          {(['confirmed', 'approved', 'user', 'tbc'] as BriefProvenance[]).map((p) => (
            <span key={p} className={`px-2 py-0.5 rounded-full font-medium ${PROVENANCE_META[p].badgeClass}`}>
              {PROVENANCE_META[p].label}
            </span>
          ))}
        </div>

        {/* Add Section Form */}
        {showAddSection && (
          <div className="no-print p-5 rounded-2xl bg-surface-card border border-primary/40 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-on-surface">Add Brief Section</h2>
              <button
                type="button"
                onClick={() => setShowAddSection(false)}
                className="p-1 rounded-lg hover:bg-surface-subtle cursor-pointer"
              >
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
              <button
                type="button"
                onClick={() => setShowAddSection(false)}
                className="px-3 py-1.5 rounded-lg text-xs text-on-surface-muted hover:bg-surface-subtle cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddSection}
                className="px-4 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold cursor-pointer"
              >
                Insert Section
              </button>
            </div>
          </div>
        )}

        {/* Document Grid */}
        <div className={printPreview ? 'max-w-3xl mx-auto w-full' : 'grid lg:grid-cols-12 gap-6 items-start'}>
          {/* Outline Nav */}
          {!printPreview && (
            <nav
              aria-label="Document Outline"
              className="no-print lg:col-span-3 lg:sticky lg:top-22 p-4 rounded-2xl bg-surface-card border border-outline"
            >
              <div className="flex items-center justify-between mb-3 px-2">
                <span className="font-display font-bold text-sm text-on-surface">Document Outline</span>
                <span className="text-xs text-on-surface-muted tabular-nums">{sections.length} sections</span>
              </div>
              <div className="flex flex-col gap-0.5 max-h-[65vh] overflow-y-auto">
                {sections.map((sec, idx) => (
                  <a
                    key={sec.id}
                    href={`#${sec.id}`}
                    className="px-2 py-1.5 rounded-lg text-xs text-on-surface-muted hover:text-primary hover:bg-surface-subtle transition-colors truncate"
                  >
                    {idx + 1}. {sec.title}
                  </a>
                ))}
              </div>
            </nav>
          )}

          {/* Main Brief Paper */}
          <article
            className={`${printPreview ? 'w-full' : 'lg:col-span-9'} print-container bg-surface-card border border-outline rounded-2xl p-6 sm:p-10 shadow-xs`}
          >
            <header className="pb-6 border-b border-outline mb-6">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary mb-2">
                <FileText className="w-3.5 h-3.5" />
                Evidence-Backed Project Brief · Prepared with BriefReady – IntentTwin
              </div>
              <h1 className="font-display font-bold text-2xl sm:text-3xl text-on-surface tracking-tight">
                {activeProject.name}
              </h1>
              <p className="mt-2 text-xs sm:text-sm text-on-surface-muted">
                Client: {activeProject.senderName} · Type: {activeProject.type} · Click any section below to edit directly.
              </p>
            </header>

            <div className="flex flex-col divide-y divide-outline">
              {sections.map((sec, idx) => {
                const prov = PROVENANCE_META[sec.provenance];
                return (
                  <section key={sec.id} id={sec.id} className="py-5 first:pt-0 last:pb-0 scroll-mt-24">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <h2 className="font-display font-bold text-base sm:text-lg text-on-surface">
                        {idx + 1}. {sec.title}
                      </h2>
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${prov.badgeClass}`}>
                        {prov.label}
                      </span>
                    </div>

                    {sec.checklist && sec.checklist.length > 0 && (
                      <ul className="mb-3 flex flex-col gap-2">
                        {sec.checklist.map((item, i) => (
                          <li key={i}>
                            <label className="inline-flex items-start gap-2.5 text-sm text-on-surface cursor-pointer">
                              <input
                                type="checkbox"
                                checked={item.checked}
                                onChange={() => handleChecklistToggle(sec.id, i)}
                                className="mt-0.5 rounded border-outline-strong text-primary focus:ring-primary-teal"
                              />
                              <span className={item.checked ? 'line-through text-on-surface-muted' : ''}>
                                {item.text}
                              </span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    )}

                    {printPreview ? (
                      <div className="text-sm text-on-surface whitespace-pre-line leading-relaxed">
                        {sec.body}
                      </div>
                    ) : (
                      <textarea
                        rows={Math.max(2, sec.body.split('\n').length)}
                        value={sec.body}
                        onChange={(e) => handleBodyChange(sec.id, e.target.value)}
                        aria-label={`Edit ${sec.title}`}
                        className="w-full rounded-xl border border-transparent hover:border-outline focus:border-primary-teal focus:bg-surface px-2.5 py-2 -mx-2.5 text-sm text-on-surface leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary-teal/30 transition-colors resize-y"
                      />
                    )}

                    <div className="mt-1.5 text-[11px] text-on-surface-muted">{sec.evidence}</div>
                  </section>
                );
              })}
            </div>
          </article>
        </div>
      </div>
    </WorkspaceLayout>
  );
}
