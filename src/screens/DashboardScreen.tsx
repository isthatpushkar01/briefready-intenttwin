import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';
import {
  FilePlus2,
  GitCompareArrows,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FolderOpen,
  Search,
  Network,
  Pencil,
  Trash2,
  Loader2,
  RefreshCw,
  Check,
  X,
  GitBranch,
  ClipboardCheck,
  Workflow,
} from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import {
  ActionButton,
  AnimatedButton,
  AnimatedCounter,
  EASE_OUT_EXPO,
  EmptyStateIllustration,
} from '../components/MotionPrimitives';
import { useApp } from '../context/AppContext';
import { computeReadiness } from '../lib/readiness';
import type { ProjectStatus } from '../types';

export function DashboardScreen() {
  const {
    user,
    projects,
    projectsLoading,
    projectsError,
    reloadProjects,
    navigate,
    openProject,
    renameProject,
    deleteProject,
    showToast,
    isDemoSession,
  } = useApp();
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'unresolved'>('newest');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const firstName = user?.name?.split(/\s+/)[0] || 'there';

  const metrics = useMemo(() => {
    let confirmed = 0;
    let unclear = 0;
    let missing = 0;
    let excluded = 0;
    let unresolved = 0;
    let pendingQuestions = 0;
    let sumReadiness = 0;
    let assessedCount = 0;

    for (const p of projects) {
      const r = computeReadiness(p);
      confirmed += r.confirmedCount;
      unclear += r.unclearCount;
      missing += r.missingCount;
      excluded += r.excludedCount;
      unresolved += r.unresolvedCount;
      if (r.percentage !== null) {
        sumReadiness += r.percentage;
        assessedCount += 1;
      }
      pendingQuestions += p.clarifications.filter((q) => !q.answered).length;
    }

    const avgReadiness = assessedCount > 0 ? Math.round(sumReadiness / assessedCount) : null;

    return {
      total: projects.length,
      confirmed,
      unresolved,
      completed: projects.filter((p) => p.status === 'Brief Ready').length,
      pendingQuestions,
      avgReadiness,
      assessedCount,
      distribution: [
        { name: 'Confirmed', count: confirmed, color: '#16A34A' },
        { name: 'Unclear', count: unclear, color: '#D97706' },
        { name: 'Missing', count: missing, color: '#DC2626' },
        { name: 'Excluded', count: excluded, color: '#64748B' },
      ],
    };
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.type.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'unresolved') {
        return computeReadiness(b).unresolvedCount - computeReadiness(a).unresolvedCount;
      }
      return b.updatedAt - a.updatedAt;
    });
  }, [projects, statusFilter, searchQuery, sortBy]);

  const handleRenameSubmit = async (id: string) => {
    const trimmed = editingName.trim();
    if (!trimmed) {
      setEditingId(null);
      return;
    }
    setBusyId(id);
    try {
      await renameProject(id, trimmed);
      setEditingId(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to rename project.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async (id: string) => {
    setBusyId(id);
    try {
      await deleteProject(id);
      setConfirmDeleteId(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete project.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const ringRadius = 38;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset =
    metrics.avgReadiness !== null ? ringCirc - (metrics.avgReadiness / 100) * ringCirc : ringCirc;

  return (
    <WorkspaceLayout
      breadcrumb="Overview"
      headerRight={
        <ActionButton
          onClick={() => navigate('analyzer')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-navy text-white text-xs sm:text-sm font-semibold hover:bg-primary transition-colors whitespace-nowrap"
        >
          <FilePlus2 className="w-4 h-4" />
          <span>New Project</span>
        </ActionButton>
      }
    >
      <div className="flex flex-col gap-6">
        {/* Welcome Hero Row */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-primary mb-1">
              Workspace Overview {isDemoSession ? '· Isolated Demo Session' : ''}
            </div>
            <h1 className="font-display font-extrabold text-[clamp(1.6rem,3vw,2.1rem)] text-navy tracking-tight">
              Good to see you, {firstName}
            </h1>
            <p className="mt-1 text-sm text-on-surface-muted">
              Track requirement confirmation rates, open decisions, scope versions, test progress, and blockers.
            </p>
          </div>
          <ActionButton
            onClick={() => navigate('analyzer')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-navy to-primary text-white text-sm font-semibold shadow-sm self-start shrink-0"
          >
            + Create New Project
            <ArrowRight className="w-4 h-4" />
          </ActionButton>
        </div>

        {/* Bento Top Analytics Row */}
        <div className="grid grid-cols-2 lg:grid-cols-12 gap-4">
          <motion.div
            whileHover={{ y: -2 }}
            transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
            className="p-5 rounded-2xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] lg:col-span-2"
          >
            <div className="text-xs font-medium text-on-surface-muted">Total Projects</div>
            <div className="mt-2 font-display font-extrabold text-3xl text-navy tabular-nums">
              <AnimatedCounter value={metrics.total} />
            </div>
            <div className="mt-1 text-[11px] text-on-surface-muted">
              {metrics.completed} completed brief{metrics.completed === 1 ? '' : 's'}
            </div>
          </motion.div>

          <motion.div
            whileHover={{ y: -2 }}
            transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
            className="p-5 rounded-2xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] lg:col-span-2"
          >
            <div className="text-xs font-medium text-on-surface-muted">Confirmed Reqs</div>
            <div className="mt-2 font-display font-extrabold text-3xl text-confirmed tabular-nums">
              <AnimatedCounter value={metrics.confirmed} />
            </div>
            <div className="mt-1 text-[11px] text-on-surface-muted">
              {metrics.unresolved} open decision{metrics.unresolved === 1 ? '' : 's'}
            </div>
          </motion.div>

          <motion.div
            whileHover={{ y: -2 }}
            transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
            className="p-5 rounded-2xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] lg:col-span-2"
          >
            <div className="text-xs font-medium text-on-surface-muted">Pending Qs</div>
            <div className="mt-2 font-display font-extrabold text-3xl text-information tabular-nums">
              <AnimatedCounter value={metrics.pendingQuestions} />
            </div>
            <div className="mt-1 text-[11px] text-on-surface-muted">Awaiting answer</div>
          </motion.div>

          {/* Animated Circular Readiness Card */}
          <motion.div
            whileHover={{ y: -2 }}
            transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
            className="col-span-2 lg:col-span-3 p-5 rounded-2xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] flex items-center gap-4"
          >
            <div className="relative w-22 h-22 shrink-0">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 92 92">
                <circle cx="46" cy="46" r={ringRadius} fill="none" stroke="var(--color-surface-subtle)" strokeWidth="8" />
                <motion.circle
                  cx="46"
                  cy="46"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--color-primary)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringCirc}
                  initial={{ strokeDashoffset: ringCirc }}
                  animate={{ strokeDashoffset: ringOffset }}
                  transition={{ duration: 0.9, ease: EASE_OUT_EXPO }}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="font-display font-extrabold text-base text-navy tabular-nums">
                  {metrics.avgReadiness !== null ? <AnimatedCounter value={metrics.avgReadiness} suffix="%" /> : '—'}
                </span>
              </div>
            </div>
            <div>
              <div className="text-xs font-display font-bold text-navy">Confirmation Rate</div>
              <p className="text-[11px] text-on-surface-muted mt-1 leading-relaxed">
                {metrics.avgReadiness !== null
                  ? `Confirmed / (Confirmed + Unclear + Missing) across ${metrics.assessedCount} project${metrics.assessedCount === 1 ? '' : 's'}.`
                  : 'Not yet available — analyze a request first.'}
              </p>
              {metrics.unresolved > 0 && (
                <p className="text-[11px] text-unclear font-semibold mt-1">
                  {metrics.unresolved} open decision{metrics.unresolved === 1 ? '' : 's'} remain
                </p>
              )}
            </div>
          </motion.div>

          {/* Recharts Requirement Distribution */}
          <div className="col-span-2 lg:col-span-3 p-4 rounded-2xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-display font-bold text-navy">Requirement Mix</span>
              <span className="text-[10px] text-on-surface-muted">All projects</span>
            </div>
            <div className="h-[88px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.distribution} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--color-on-surface-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: 'var(--color-on-surface-muted)' }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    cursor={{ fill: 'rgba(20, 184, 166, 0.12)' }}
                    contentStyle={{
                      borderRadius: '12px',
                      backgroundColor: 'var(--color-surface-card)',
                      border: '1px solid var(--color-outline)',
                      color: 'var(--color-on-surface)',
                      fontSize: '12px',
                      boxShadow: 'var(--shadow-soft)',
                    }}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {metrics.distribution.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Main 2-column content */}
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left: Projects List */}
          <section className="lg:col-span-8 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h2 className="font-display font-bold text-lg text-navy">Projects</h2>
                <span className="text-xs text-on-surface-muted tabular-nums">· {filteredProjects.length}</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-on-surface-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter projects..."
                    className="pl-8 pr-3 py-1.5 w-36 sm:w-44 rounded-xl border border-outline bg-surface-card text-xs text-navy focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>

                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-surface-subtle">
                  {(['all', 'Conflict Detected', 'In Review', 'Brief Ready'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        statusFilter === st
                          ? 'bg-surface-card text-navy shadow-xs font-semibold'
                          : 'text-on-surface-muted hover:text-navy'
                      }`}
                    >
                      {st === 'all' ? 'All' : st === 'Conflict Detected' ? 'Conflicts' : st === 'In Review' ? 'Review' : 'Ready'}
                    </button>
                  ))}
                </div>

                <select
                  aria-label="Sort projects"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'newest' | 'unresolved')}
                  className="rounded-xl border border-outline bg-surface-card text-xs font-medium text-navy py-1.5 px-2.5"
                >
                  <option value="newest">Newest</option>
                  <option value="unresolved">Most Unresolved</option>
                </select>
              </div>
            </div>

            {projectsLoading ? (
              <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading projects">
                {[0, 1, 2].map((skeleton) => (
                  <div
                    key={skeleton}
                    className="p-5 rounded-2xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] flex flex-col gap-4"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 space-y-2">
                        <div className="h-3 w-36 rounded-md br-shimmer" />
                        <div className="h-5 w-56 rounded-lg br-shimmer" />
                      </div>
                      <div className="h-6 w-24 rounded-full br-shimmer" />
                    </div>
                    <div className="pt-3 border-t border-outline flex items-center justify-between gap-4">
                      <div className="h-2.5 flex-1 max-w-xs rounded-full br-shimmer" />
                      <div className="h-8 w-20 rounded-xl br-shimmer" />
                    </div>
                  </div>
                ))}
                <span className="sr-only inline-flex items-center gap-2"><Loader2 className="w-4 h-4" />Loading projects...</span>
              </div>
            ) : projectsError ? (
              <div className="p-8 rounded-3xl bg-surface-card border border-missing/30 text-center flex flex-col items-center gap-3 shadow-[var(--shadow-soft)]">
                <EmptyStateIllustration variant="disconnected" />
                <h3 className="font-display font-bold text-base text-navy mt-1">Unable to load projects</h3>
                <p className="text-xs text-on-surface-muted max-w-md">{projectsError}</p>
                <AnimatedButton
                  onClick={() => void reloadProjects()}
                  className="mt-2 px-4 py-2 rounded-xl text-xs"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry Connection</span>
                </AnimatedButton>
              </div>
            ) : filteredProjects.length === 0 ? (
              <div className="p-10 rounded-3xl bg-surface-card border border-outline text-center shadow-[var(--shadow-soft)] flex flex-col items-center">
                <EmptyStateIllustration variant="document" />
                <span className="sr-only"><FolderOpen /></span>
                <h3 className="font-display font-bold text-lg text-navy mt-4">
                  {projects.length === 0 ? 'Your workspace is ready.' : 'No matching projects'}
                </h3>
                <p className="mt-1.5 text-sm text-on-surface-muted max-w-md mx-auto">
                  {projects.length === 0
                    ? 'Paste a client email or project note to extract evidence-backed requirements and build a structured brief.'
                    : 'Adjust your search term or status filter to view your saved projects.'}
                </p>
                <AnimatedButton
                  onClick={() => {
                    if (projects.length === 0) {
                      navigate('analyzer');
                    } else {
                      setStatusFilter('all');
                      setSearchQuery('');
                    }
                  }}
                  className="mt-5 px-5 py-2.5 rounded-xl text-sm"
                >
                  <FilePlus2 className="w-4 h-4" />
                  <span>{projects.length === 0 ? 'Create Your First Project' : 'Reset Filters'}</span>
                </AnimatedButton>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {filteredProjects.map((project, idx) => {
                  const stats = computeReadiness(project);
                  const isOwner = user?.uid === project.ownerId;
                  const statusClass =
                    project.status === 'Conflict Detected'
                      ? 'bg-conflict-bg text-on-conflict-bg'
                      : project.status === 'Brief Ready'
                        ? 'bg-confirmed-bg text-on-confirmed-bg'
                        : 'bg-unclear-bg text-on-unclear-bg';
                  return (
                    <motion.div
                      key={project.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, delay: idx * 0.04, ease: EASE_OUT_EXPO }}
                      className="p-5 rounded-2xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] hover:border-primary/35 hover:shadow-[var(--shadow-elevated)] transition-all"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-on-surface-muted mb-1">
                            <span>{project.updatedLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span>{project.type}</span>
                            {!isOwner && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-primary font-semibold">Shared</span>
                              </>
                            )}
                          </div>

                          {editingId === project.id ? (
                            <div className="flex items-center gap-2 max-w-md">
                              <input
                                type="text"
                                value={editingName}
                                onChange={(e) => setEditingName(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') void handleRenameSubmit(project.id);
                                  if (e.key === 'Escape') setEditingId(null);
                                }}
                                autoFocus
                                className="flex-1 rounded-lg border border-primary bg-surface px-2.5 py-1 text-sm font-semibold text-navy focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={busyId === project.id}
                                onClick={() => void handleRenameSubmit(project.id)}
                                aria-label="Save name"
                                className="p-1.5 rounded-lg bg-primary text-white hover:bg-primary-dark cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                aria-label="Cancel rename"
                                className="p-1.5 rounded-lg bg-surface-subtle text-on-surface-muted hover:text-navy cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openProject(project.id, 'project-details')}
                              className="font-display font-bold text-base sm:text-lg text-navy hover:text-primary transition-colors text-left cursor-pointer"
                            >
                              {project.name}
                            </button>
                          )}
                        </div>

                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 self-start ${statusClass}`}>
                          {project.status === 'Conflict Detected' ? (
                            <AlertTriangle className="w-3.5 h-3.5" />
                          ) : project.status === 'Brief Ready' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <Clock className="w-3.5 h-3.5" />
                          )}
                          {project.status}
                        </span>
                      </div>

                      <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-outline">
                        <div className="flex-1 max-w-sm">
                          <div className="flex items-center justify-between text-xs mb-1.5 tabular-nums">
                            <span className="text-on-surface-muted">
                              {stats.confirmedCount} Confirmed · {stats.unresolvedCount} Open
                            </span>
                            <span className="font-bold text-navy">
                              {stats.percentage !== null ? `${stats.percentage}%` : 'Not assessed yet'}
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-surface-subtle overflow-hidden">
                            <motion.div
                              className="h-full rounded-full bg-gradient-to-r from-navy to-primary-bright"
                              initial={{ width: 0 }}
                              animate={{ width: `${stats.percentage ?? 0}%` }}
                              transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-start sm:self-auto">
                          {isOwner && confirmDeleteId === project.id ? (
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] font-semibold text-missing">Delete?</span>
                              <button
                                type="button"
                                disabled={busyId === project.id}
                                onClick={() => void handleConfirmDelete(project.id)}
                                className="px-2.5 py-1.5 rounded-lg bg-missing text-white text-xs font-semibold cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2.5 py-1.5 rounded-lg bg-surface-subtle text-navy text-xs font-semibold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <>
                              {isOwner && (
                                <>
                                  <button
                                    type="button"
                                    aria-label={`Rename ${project.name}`}
                                    onClick={() => {
                                      setEditingId(project.id);
                                      setEditingName(project.name);
                                    }}
                                    className="p-2 rounded-xl border border-outline bg-surface hover:bg-surface-subtle text-on-surface-muted hover:text-navy transition-colors cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Delete ${project.name}`}
                                    onClick={() => setConfirmDeleteId(project.id)}
                                    className="p-2 rounded-xl border border-outline bg-surface hover:bg-missing-bg text-on-surface-muted hover:text-missing transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                              <ActionButton
                                onClick={() => openProject(project.id, project.status === 'Conflict Detected' ? 'analysis' : 'brief')}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-mint-soft hover:bg-primary text-on-mint-accent hover:text-white text-xs font-semibold transition-colors whitespace-nowrap"
                              >
                                Open
                                <ArrowRight className="w-3.5 h-3.5" />
                              </ActionButton>
                            </>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right Quick Actions Panel */}
          <aside className="lg:col-span-4 flex flex-col gap-5">
            <div className="p-5 rounded-2xl bg-surface-card border border-outline shadow-[var(--shadow-soft)]">
              <h2 className="font-display font-bold text-base text-navy mb-3">Quick Workflows</h2>
              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate('analyzer')}
                  className="p-3.5 rounded-xl bg-mint-tint border border-mint-accent/70 hover:border-primary transition-colors text-left flex items-center gap-3 cursor-pointer"
                >
                  <FilePlus2 className="w-5 h-5 text-primary shrink-0" />
                  <div>
                    <div className="text-sm font-semibold text-navy">Analyze Client Request</div>
                    <div className="text-xs text-on-surface-muted">Extract evidence-backed scope</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('intenttwin')}
                  className="p-3.5 rounded-xl bg-surface border border-outline hover:border-primary/40 transition-colors text-left flex items-center gap-3 cursor-pointer"
                >
                  <GitCompareArrows className="w-5 h-5 text-primary shrink-0" />
                  <div>
                    <div className="text-sm font-semibold text-navy">Launch IntentTwin</div>
                    <div className="text-xs text-on-surface-muted">Compare client &amp; dev answers</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('scope-intelligence')}
                  className="p-3.5 rounded-xl bg-surface border border-outline hover:border-primary/40 transition-colors text-left flex items-center gap-3 cursor-pointer"
                >
                  <GitBranch className="w-5 h-5 text-primary shrink-0" />
                  <div>
                    <div className="text-sm font-semibold text-navy">Scope Intelligence</div>
                    <div className="text-xs text-on-surface-muted">Diff changes &amp; version history</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('acceptance-testing')}
                  className="p-3.5 rounded-xl bg-surface border border-outline hover:border-primary/40 transition-colors text-left flex items-center gap-3 cursor-pointer"
                >
                  <ClipboardCheck className="w-5 h-5 text-confirmed shrink-0" />
                  <div>
                    <div className="text-sm font-semibold text-navy">Acceptance &amp; Testing</div>
                    <div className="text-xs text-on-surface-muted">Given–When–Then &amp; test tracker</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('dependency-map')}
                  className="p-3.5 rounded-xl bg-surface border border-outline hover:border-primary/40 transition-colors text-left flex items-center gap-3 cursor-pointer"
                >
                  <Workflow className="w-5 h-5 text-information shrink-0" />
                  <div>
                    <div className="text-sm font-semibold text-navy">Dependency Map</div>
                    <div className="text-xs text-on-surface-muted">Blockers, cycles &amp; impact graph</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('requirement-map')}
                  className="p-3.5 rounded-xl bg-surface border border-outline hover:border-primary/40 transition-colors text-left flex items-center gap-3 cursor-pointer"
                >
                  <Network className="w-5 h-5 text-navy shrink-0" />
                  <div>
                    <div className="text-sm font-semibold text-navy">Requirement Map</div>
                    <div className="text-xs text-on-surface-muted">Explore connected project graph</div>
                  </div>
                </button>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-gradient-to-br from-navy to-primary-dark text-white shadow-[var(--shadow-soft)]">
              <div className="text-xs font-semibold text-mint-accent mb-1">Pro Tip</div>
              <p className="text-sm leading-relaxed text-slate-100">
                Press <kbd className="px-1.5 py-0.5 rounded bg-white/15 font-mono text-xs">Ctrl + K</kbd> anytime to search projects, open the Requirement Map, or jump straight into IntentTwin.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </WorkspaceLayout>
  );
}
