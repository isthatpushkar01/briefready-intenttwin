import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  List,
  Network,
  ArrowRight,
  MessageCircleQuestion,
  FolderOpen,
  FilePlus2,
} from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { useApp } from '../context/AppContext';
import type { RequirementCategory, RequirementItem } from '../types';

const CATEGORIES: RequirementCategory[] = [
  'Deliverables',
  'Features',
  'Design',
  'Deadline',
  'Content',
  'Responsibilities',
  'Constraints',
  'Acceptance Criteria',
];

export function RequirementMapScreen() {
  const { activeProject, navigate } = useApp();
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [selectedCat, setSelectedCat] = useState<RequirementCategory>('Deliverables');

  const requirements = activeProject?.requirements || [];

  const grouped = useMemo(() => {
    return CATEGORIES.map((cat) => {
      const items = requirements.filter((r) => r.category === cat);
      const hasMissing = items.some((r) => r.classification === 'missing');
      const hasUnclear = items.some((r) => r.classification === 'unclear');
      const allConfirmed =
        items.length > 0 && items.every((r) => r.classification === 'confirmed' || r.classification === 'excluded');
      const status =
        items.length === 0
          ? 'empty'
          : hasMissing
            ? 'missing'
            : hasUnclear
              ? 'unclear'
              : allConfirmed
                ? 'confirmed'
                : 'unclear';
      return { category: cat, items, status };
    });
  }, [requirements]);

  if (!activeProject) {
    return (
      <WorkspaceLayout breadcrumb="Interactive Requirement Map">
        <div className="p-12 rounded-3xl bg-surface-card border border-outline text-center max-w-xl mx-auto">
          <FolderOpen className="w-9 h-9 text-primary mx-auto mb-3 opacity-80" />
          <h1 className="font-display font-bold text-xl text-navy">No project selected</h1>
          <p className="mt-1.5 text-sm text-on-surface-muted">
            Create or open a project to explore its interactive requirement graph.
          </p>
          <button
            type="button"
            onClick={() => navigate('analyzer')}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4" />
            Create Your First Project
          </button>
        </div>
      </WorkspaceLayout>
    );
  }

  const activeGroup = grouped.find((g) => g.category === selectedCat) || grouped[0];

  const statusTone = (status: string) => {
    if (status === 'confirmed') return 'border-confirmed bg-confirmed-bg/60 text-on-confirmed-bg';
    if (status === 'missing') return 'border-missing bg-missing-bg/60 text-on-missing-bg';
    if (status === 'unclear') return 'border-unclear bg-unclear-bg/60 text-on-unclear-bg';
    return 'border-outline bg-surface text-on-surface-muted';
  };

  const renderBadge = (r: RequirementItem) => {
    if (r.classification === 'confirmed') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-confirmed">
          <CheckCircle2 className="w-3.5 h-3.5" /> Confirmed
        </span>
      );
    }
    if (r.classification === 'missing') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-missing">
          <HelpCircle className="w-3.5 h-3.5" /> Missing
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-unclear">
        <AlertTriangle className="w-3.5 h-3.5" /> {r.classification === 'excluded' ? 'Excluded' : 'Unclear'}
      </span>
    );
  };

  return (
    <WorkspaceLayout
      breadcrumb="Interactive Requirement Map"
      headerRight={
        <div className="inline-flex items-center p-1 rounded-xl bg-surface-subtle">
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
              viewMode === 'map' ? 'bg-surface-card text-navy shadow-xs' : 'text-on-surface-muted'
            }`}
          >
            <Network className="w-3.5 h-3.5" /> Map
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
              viewMode === 'list' ? 'bg-surface-card text-navy shadow-xs' : 'text-on-surface-muted'
            }`}
          >
            <List className="w-3.5 h-3.5" /> List
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        <div>
          <div className="text-xs font-display font-bold text-primary mb-1">
            Connected Project Overview · Generated from your saved requirements
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-navy tracking-tight">
            Requirement Map
          </h1>
          <p className="mt-1 text-sm text-on-surface-muted">
            Select any category node to inspect linked requirements, verified source quotes, and gaps.
          </p>
        </div>

        {viewMode === 'map' ? (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 p-6 sm:p-8 rounded-3xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] relative overflow-hidden">
              <div className="flex flex-col items-center">
                <div className="px-6 py-4 rounded-2xl bg-gradient-to-br from-navy to-primary-dark text-white text-center shadow-lg max-w-sm w-full">
                  <div className="text-[11px] font-semibold text-mint-accent mb-1">Project Objective</div>
                  <div className="font-display font-bold text-sm sm:text-base truncate">
                    {activeProject.name}
                  </div>
                </div>

                <div className="w-0.5 h-7 bg-gradient-to-b from-primary to-outline" aria-hidden="true" />

                <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-3 relative">
                  {grouped.map((group) => {
                    const active = group.category === selectedCat;
                    return (
                      <motion.button
                        key={group.category}
                        type="button"
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => setSelectedCat(group.category)}
                        className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${statusTone(group.status)} ${
                          active ? 'ring-2 ring-primary ring-offset-2 shadow-md' : 'opacity-90 hover:opacity-100'
                        }`}
                      >
                        <div className="font-display font-bold text-xs truncate">{group.category}</div>
                        <div className="text-[11px] mt-1 font-mono tabular-nums opacity-85">
                          {group.items.length} item{group.items.length === 1 ? '' : 's'}
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-outline flex flex-wrap items-center justify-center gap-4 text-[11px] text-on-surface-muted">
                <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-confirmed" /> Confirmed</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-unclear" /> Needs Clarification</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-missing" /> Missing Decision</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-outline-strong" /> None Extracted</span>
              </div>
            </div>

            <aside className="lg:col-span-5 p-6 rounded-3xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-outline">
                <div>
                  <div className="text-xs text-on-surface-muted">Selected Node</div>
                  <h2 className="font-display font-bold text-xl text-navy">{activeGroup.category}</h2>
                </div>
                <span className="text-xs font-mono font-semibold text-primary tabular-nums">
                  {activeGroup.items.length} linked
                </span>
              </div>

              {activeGroup.items.length === 0 ? (
                <div className="py-6 text-center text-sm text-on-surface-muted">
                  No items were extracted under {activeGroup.category} yet.
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {activeGroup.items.map((item) => (
                    <div key={item.id} className="p-4 rounded-2xl bg-surface border border-outline">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-display font-semibold text-sm text-navy">{item.title}</span>
                      </div>
                      <div className="mb-2">{renderBadge(item)}</div>
                      {item.classification !== 'missing' && item.quote && (
                        <p className="text-xs text-navy/80 italic mb-1.5">“{item.quote}”</p>
                      )}
                      <p className="text-xs text-on-surface-muted">{item.explanation}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => navigate('clarification')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-mint-soft text-on-mint-accent text-xs font-semibold hover:bg-primary hover:text-white transition-colors cursor-pointer"
                >
                  <MessageCircleQuestion className="w-4 h-4" />
                  Clarify Gaps
                </button>
                <button
                  type="button"
                  onClick={() => navigate('analysis')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-navy text-white text-xs font-semibold hover:bg-primary transition-colors cursor-pointer"
                >
                  Edit in Evidence
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </aside>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {grouped
              .filter((g) => g.items.length > 0)
              .map((g) => (
                <div key={g.category} className="p-5 rounded-2xl bg-surface-card border border-outline shadow-[var(--shadow-soft)]">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="font-display font-bold text-base text-navy">{g.category}</h2>
                    <span className="text-xs font-mono text-on-surface-muted tabular-nums">{g.items.length}</span>
                  </div>
                  <ul className="space-y-2.5">
                    {g.items.map((item) => (
                      <li key={item.id} className="p-3 rounded-xl bg-surface border border-outline flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-navy truncate">{item.title}</span>
                        {renderBadge(item)}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
          </div>
        )}
      </div>
    </WorkspaceLayout>
  );
}
