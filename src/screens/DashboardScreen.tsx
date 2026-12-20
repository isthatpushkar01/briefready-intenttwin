import { useMemo, useState } from 'react';
import {
  FilePlus2,
  GitCompareArrows,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FolderOpen,
} from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { useApp } from '../context/AppContext';
import { computeReadiness } from '../data/seed';
import type { ProjectStatus } from '../types';

export function DashboardScreen() {
  const { user, projects, navigate, openProject } = useApp();
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'unresolved'>('newest');

  const firstName = user.name.split(/\s+/)[0] || 'there';

  const kpis = useMemo(() => {
    const total = projects.length;
    const draftBriefs = projects.filter((p) => p.status !== 'Brief Ready').length;
    const unresolved = projects.reduce((sum, p) => sum + computeReadiness(p).unresolvedCount, 0);
    const completed = projects.filter((p) => p.status === 'Brief Ready').length;
    return { total, draftBriefs, unresolved, completed };
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const list =
      statusFilter === 'all' ? projects : projects.filter((p) => p.status === statusFilter);
    return [...list].sort((a, b) => {
      if (sortBy === 'unresolved') {
        return computeReadiness(b).unresolvedCount - computeReadiness(a).unresolvedCount;
      }
      return b.updatedAt - a.updatedAt;
    });
  }, [projects, statusFilter, sortBy]);

  const recentDecisions = useMemo(() => {
    return projects.slice(0, 3).map((p) => {
      const stats = computeReadiness(p);
      const conflict = p.scenarios.find(
        (s) => s.revealed && s.clientAnswer && s.devAnswer && s.clientAnswer !== s.devAnswer && !s.resolved
      );
      if (conflict) {
        return {
          id: `${p.id}-c`,
          projectId: p.id,
          project: p.name,
          title: '4:00 PM Booking Status',
          statusLabel: 'Conflict',
          tone: 'text-on-conflict-bg bg-conflict-bg',
          route: 'conflicts' as const,
        };
      }
      if (stats.unclearCount > 0) {
        const unclearReq = p.requirements.find((r) => r.classification === 'unclear');
        return {
          id: `${p.id}-u`,
          projectId: p.id,
          project: p.name,
          title: unclearReq?.title || 'Pending Clarification',
          statusLabel: 'Unclear',
          tone: 'text-on-unclear-bg bg-unclear-bg',
          route: 'analysis' as const,
        };
      }
      return {
        id: `${p.id}-a`,
        projectId: p.id,
        project: p.name,
        title: p.requirements[0]?.title || 'Core Scope',
        statusLabel: 'Confirmed',
        tone: 'text-on-confirmed-bg bg-confirmed-bg',
        route: 'brief' as const,
      };
    });
  }, [projects]);

  return (
    <WorkspaceLayout
      breadcrumb="Overview"
      headerRight={
        <button
          type="button"
          onClick={() => navigate('analyzer')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-on-primary text-xs sm:text-sm font-semibold hover:bg-primary-teal transition-colors cursor-pointer whitespace-nowrap"
        >
          <FilePlus2 className="w-4 h-4" />
          <span>New Project</span>
        </button>
      }
    >
      <div className="flex flex-col gap-6 br-fade-up">
        {/* Welcome Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-on-surface tracking-tight">
              Good to see you, {firstName}
            </h1>
            <p className="mt-1 text-sm text-on-surface-muted">
              Track requirement clarity, resolve IntentTwin decisions, and continue your draft briefs.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('analyzer')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary-teal transition-colors cursor-pointer self-start shrink-0"
          >
            Create New Project
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl bg-surface-card border border-outline">
            <div className="text-xs font-medium text-on-surface-muted">Total Projects</div>
            <div className="mt-2 font-display font-bold text-3xl text-on-surface tabular-nums">
              {kpis.total}
            </div>
            <div className="mt-1 text-xs text-on-surface-muted">Active workspace briefs</div>
          </div>
          <div className="p-5 rounded-2xl bg-surface-card border border-outline">
            <div className="text-xs font-medium text-on-surface-muted">Draft Briefs</div>
            <div className="mt-2 font-display font-bold text-3xl text-on-surface tabular-nums">
              {kpis.draftBriefs}
            </div>
            <div className="mt-1 text-xs text-on-surface-muted">In progress or under review</div>
          </div>
          <div className="p-5 rounded-2xl bg-surface-card border border-outline">
            <div className="text-xs font-medium text-on-surface-muted">Unresolved Decisions</div>
            <div className="mt-2 font-display font-bold text-3xl text-unclear tabular-nums">
              {kpis.unresolved}
            </div>
            <div className="mt-1 text-xs text-on-surface-muted">Awaiting client or IntentTwin sign-off</div>
          </div>
          <div className="p-5 rounded-2xl bg-surface-card border border-outline">
            <div className="text-xs font-medium text-on-surface-muted">Completed Reviews</div>
            <div className="mt-2 font-display font-bold text-3xl text-confirmed tabular-nums">
              {kpis.completed}
            </div>
            <div className="mt-1 text-xs text-on-surface-muted">Mutually approved briefs</div>
          </div>
        </div>

        {/* Main 2-column content */}
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left: Recent Projects */}
          <section className="lg:col-span-8 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <h2 className="font-display font-bold text-lg text-on-surface">Recent Projects</h2>
                <span className="text-xs text-on-surface-muted">· {filteredProjects.length} shown</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-surface-subtle">
                  {(['all', 'Conflict Detected', 'In Review', 'Brief Ready'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        statusFilter === st
                          ? 'bg-surface-card text-on-surface shadow-xs font-semibold'
                          : 'text-on-surface-muted hover:text-on-surface'
                      }`}
                    >
                      {st === 'all' ? 'All' : st === 'Conflict Detected' ? 'Conflicts' : st === 'In Review' ? 'In Review' : 'Ready'}
                    </button>
                  ))}
                </div>

                <select
                  aria-label="Sort projects"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'newest' | 'unresolved')}
                  className="rounded-xl border border-outline bg-surface-card text-xs font-medium text-on-surface py-1.5 px-3 focus:outline-none focus:ring-2 focus:ring-primary-teal"
                >
                  <option value="newest">Updated: Newest</option>
                  <option value="unresolved">Most Unresolved</option>
                </select>
              </div>
            </div>

            {filteredProjects.length === 0 ? (
              <div className="p-10 rounded-2xl bg-surface-card border border-outline text-center">
                <FolderOpen className="w-8 h-8 text-on-surface-muted mx-auto mb-3" />
                <h3 className="font-display font-semibold text-base text-on-surface">No projects match this filter</h3>
                <p className="mt-1 text-sm text-on-surface-muted max-w-md mx-auto">
                  Paste your first client message or clear the status filter to see your saved briefs.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('all');
                    navigate('analyzer');
                  }}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-on-primary text-sm font-semibold cursor-pointer"
                >
                  Create New Project
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {filteredProjects.map((project) => {
                  const stats = computeReadiness(project);
                  const statusClass =
                    project.status === 'Conflict Detected'
                      ? 'bg-conflict-bg text-on-conflict-bg'
                      : project.status === 'Brief Ready'
                        ? 'bg-confirmed-bg text-on-confirmed-bg'
                        : 'bg-unclear-bg text-on-unclear-bg';
                  return (
                    <div
                      key={project.id}
                      className="p-5 rounded-2xl bg-surface-card border border-outline hover:border-outline-strong transition-colors"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-on-surface-muted mb-1">
                            <span>{project.updatedLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span>{project.type}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => openProject(project.id, 'project-details')}
                            className="font-display font-bold text-base sm:text-lg text-on-surface hover:text-primary transition-colors text-left cursor-pointer"
                          >
                            {project.name}
                          </button>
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

                      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-on-surface-muted tabular-nums">
                        <span className="font-semibold text-on-surface">
                          {stats.unresolvedCount} Unresolved
                        </span>
                        <span>{stats.confirmedCount} Confirmed</span>
                        <span>{stats.unclearCount} Unclear</span>
                        <span>{stats.missingCount} Missing</span>
                      </div>

                      <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-outline">
                        <div className="flex-1 max-w-sm">
                          <div className="flex items-center justify-between text-xs mb-1.5">
                            <span className="text-on-surface-muted">Decision Progress</span>
                            <span className="font-semibold text-on-surface tabular-nums">
                              {stats.percentage}% resolved
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-surface-subtle overflow-hidden">
                            <div
                              className="h-full rounded-full bg-primary transition-all duration-300"
                              style={{ width: `${stats.percentage}%` }}
                            />
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => openProject(project.id, project.status === 'Conflict Detected' ? 'analysis' : 'brief')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-surface-subtle hover:bg-mint-accent/60 text-on-surface text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
                        >
                          Continue Project
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right Column: Quick Start & Recently Reviewed */}
          <aside className="lg:col-span-4 flex flex-col gap-5">
            <div className="p-5 rounded-2xl bg-surface-card border border-outline">
              <h2 className="font-display font-bold text-base text-on-surface mb-3">Quick Start</h2>
              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate('analyzer')}
                  className="p-3.5 rounded-xl bg-mint-tint border border-mint-accent hover:border-primary transition-colors text-left flex items-center gap-3 cursor-pointer"
                >
                  <FilePlus2 className="w-5 h-5 text-primary shrink-0" />
                  <div>
                    <div className="text-sm font-semibold text-on-surface">Paste Client Request</div>
                    <div className="text-xs text-on-surface-muted">Analyze a new message with AI</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('intenttwin')}
                  className="p-3.5 rounded-xl bg-surface border border-outline hover:border-outline-strong transition-colors text-left flex items-center gap-3 cursor-pointer"
                >
                  <GitCompareArrows className="w-5 h-5 text-primary shrink-0" />
                  <div>
                    <div className="text-sm font-semibold text-on-surface">Launch IntentTwin</div>
                    <div className="text-xs text-on-surface-muted">Compare client &amp; dev answers</div>
                  </div>
                </button>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-surface-card border border-outline">
              <h2 className="font-display font-bold text-base text-on-surface mb-3">Recently Reviewed</h2>
              <div className="flex flex-col divide-y divide-outline">
                {recentDecisions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openProject(item.projectId, item.route)}
                    className="py-3 first:pt-0 last:pb-0 text-left flex items-start justify-between gap-3 hover:opacity-80 transition-opacity cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-on-surface truncate">{item.title}</div>
                      <div className="text-xs text-on-surface-muted truncate mt-0.5">{item.project}</div>
                    </div>
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${item.tone}`}>
                      {item.statusLabel}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </WorkspaceLayout>
  );
}
