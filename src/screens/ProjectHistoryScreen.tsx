import { useMemo, useState } from 'react';
import {
  Search,
  LayoutGrid,
  List,
  FilePlus2,
  Copy,
  Trash2,
  Pencil,
  Check,
  X,
  ArrowRight,
  FolderOpen,
  Loader2,
} from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { useApp } from '../context/AppContext';
import { computeReadiness } from '../lib/readiness';
import type { ProjectStatus, ProjectType } from '../types';

export function ProjectHistoryScreen() {
  const {
    projects,
    projectsLoading,
    user,
    navigate,
    openProject,
    renameProject,
    duplicateProject,
    deleteProject,
    showToast,
  } = useApp();

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | ProjectType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects
      .filter((p) => {
        if (typeFilter !== 'all' && p.type !== typeFilter) return false;
        if (statusFilter !== 'all' && p.status !== statusFilter) return false;
        if (q && !p.name.toLowerCase().includes(q) && !p.senderName.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => (sortOrder === 'newest' ? b.updatedAt - a.updatedAt : a.updatedAt - b.updatedAt));
  }, [projects, query, typeFilter, statusFilter, sortOrder]);

  const statusTone = (status: ProjectStatus) =>
    status === 'Conflict Detected'
      ? 'bg-conflict-bg text-on-conflict-bg'
      : status === 'Brief Ready'
        ? 'bg-confirmed-bg text-on-confirmed-bg'
        : 'bg-unclear-bg text-on-unclear-bg';

  const handleRename = async (id: string) => {
    setBusyId(id);
    try {
      await renameProject(id, renameDraft);
      setRenamingId(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to rename project.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDuplicate = async (id: string) => {
    setBusyId(id);
    try {
      await duplicateProject(id);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to duplicate project.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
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

  return (
    <WorkspaceLayout
      breadcrumb="Project History"
      headerRight={
        <button
          type="button"
          onClick={() => navigate('analyzer')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-teal cursor-pointer whitespace-nowrap"
        >
          <FilePlus2 className="w-3.5 h-3.5" />
          New Project
        </button>
      }
    >
      <div className="flex flex-col gap-5 br-fade-up">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-on-surface tracking-tight">
              Project History
            </h1>
            <p className="mt-1 text-sm text-on-surface-muted">
              Search, open, rename, duplicate, or delete your saved project briefs.
            </p>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="p-4 rounded-2xl bg-surface-card border border-outline flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search projects or clients..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-outline bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-teal"
            />
          </div>

          <select
            aria-label="Filter by project type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | ProjectType)}
            className="rounded-xl border border-outline bg-surface text-xs font-medium py-2 px-3"
          >
            <option value="all">All Project Types</option>
            <option value="Appointment Booking">Appointment Booking</option>
            <option value="Website Development">Website Development</option>
            <option value="E-commerce Platform">E-commerce Platform</option>
            <option value="Mobile Application">Mobile Application</option>
            <option value="UI/UX Design">UI/UX Design</option>
            <option value="Custom Dashboard">Custom Dashboard</option>
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ProjectStatus)}
            className="rounded-xl border border-outline bg-surface text-xs font-medium py-2 px-3"
          >
            <option value="all">All Statuses</option>
            <option value="Conflict Detected">Conflict Detected</option>
            <option value="In Review">In Review</option>
            <option value="Brief Ready">Brief Ready</option>
          </select>

          <select
            aria-label="Sort order"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
            className="rounded-xl border border-outline bg-surface text-xs font-medium py-2 px-3"
          >
            <option value="newest">Sort: Recently Updated</option>
            <option value="oldest">Sort: Oldest First</option>
          </select>

          <div className="inline-flex items-center p-1 rounded-xl bg-surface-subtle">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`p-1.5 rounded-lg cursor-pointer ${viewMode === 'grid' ? 'bg-surface-card text-primary shadow-xs' : 'text-on-surface-muted'}`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`p-1.5 rounded-lg cursor-pointer ${viewMode === 'list' ? 'bg-surface-card text-primary shadow-xs' : 'text-on-surface-muted'}`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Delete Confirmation Inline Banner */}
        {confirmDeleteId && (
          <div className="p-4 rounded-xl bg-missing-bg border border-missing/30 flex flex-wrap items-center justify-between gap-3 text-sm text-on-missing-bg">
            <span>Delete this project permanently from your account? This cannot be undone.</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-3 py-1.5 rounded-lg bg-surface-card text-on-surface text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === confirmDeleteId}
                onClick={() => void handleDelete(confirmDeleteId)}
                className="px-3 py-1.5 rounded-lg bg-missing text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {busyId === confirmDeleteId ? 'Deleting...' : 'Delete Project'}
              </button>
            </div>
          </div>
        )}

        {/* Content */}
        {projectsLoading ? (
          <div className="p-12 rounded-2xl bg-surface-card border border-outline flex flex-col items-center gap-3 text-sm text-on-surface-muted">
            <Loader2 className="w-6 h-6 text-primary animate-spin" />
            <span>Loading project history...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 rounded-2xl bg-surface-card border border-outline text-center">
            <FolderOpen className="w-9 h-9 text-primary mx-auto mb-3 opacity-80" />
            <h2 className="font-display font-bold text-lg text-on-surface">
              {projects.length === 0 ? 'Your workspace is ready.' : 'No matching projects found'}
            </h2>
            <p className="mt-1 text-sm text-on-surface-muted max-w-md mx-auto">
              {projects.length === 0
                ? 'Analyze your first client request to create a persistent, evidence-backed project brief.'
                : 'Clear your search and filter criteria to view all saved projects.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              {projects.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setTypeFilter('all');
                    setStatusFilter('all');
                  }}
                  className="px-4 py-2 rounded-xl border border-outline text-xs font-semibold cursor-pointer"
                >
                  Clear Filters
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('analyzer')}
                className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold cursor-pointer"
              >
                + Create Your First Project
              </button>
            </div>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((p) => {
              const stats = computeReadiness(p);
              const isRenaming = renamingId === p.id;
              const isOwner = user?.uid === p.ownerId;
              return (
                <div
                  key={p.id}
                  className="p-5 rounded-2xl bg-surface-card border border-outline flex flex-col justify-between gap-4 hover:border-outline-strong transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs text-on-surface-muted">{p.type}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${statusTone(p.status)}`}>
                        {p.status}
                      </span>
                    </div>

                    {isRenaming ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void handleRename(p.id);
                            if (e.key === 'Escape') setRenamingId(null);
                          }}
                          className="flex-1 rounded-lg border border-primary bg-surface px-2 py-1 text-sm"
                          autoFocus
                        />
                        <button
                          type="button"
                          disabled={busyId === p.id}
                          onClick={() => void handleRename(p.id)}
                          className="p-1.5 rounded-lg bg-primary text-white cursor-pointer"
                          aria-label="Save name"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingId(null)}
                          className="p-1.5 rounded-lg bg-surface-subtle cursor-pointer"
                          aria-label="Cancel rename"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openProject(p.id, 'project-details')}
                        className="font-display font-bold text-base text-on-surface hover:text-primary text-left cursor-pointer"
                      >
                        {p.name}
                      </button>
                    )}

                    <div className="mt-2 text-xs text-on-surface-muted">
                      {p.updatedLabel}
                      {!isOwner ? ' · Shared with you' : ''}
                    </div>

                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs mb-1 tabular-nums">
                        <span className="text-on-surface-muted">
                          {stats.confirmedCount} Confirmed · {stats.unresolvedCount} Open
                        </span>
                        <span className="font-semibold text-on-surface">
                          {stats.percentage !== null ? `${stats.percentage}%` : 'Not assessed yet'}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-surface-subtle overflow-hidden">
                        <div className="h-full bg-primary rounded-full" style={{ width: `${stats.percentage ?? 0}%` }} />
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-outline flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      {isOwner && (
                        <>
                          <button
                            type="button"
                            title="Rename"
                            onClick={() => {
                              setRenamingId(p.id);
                              setRenameDraft(p.name);
                            }}
                            className="p-1.5 rounded-lg text-on-surface-muted hover:text-on-surface hover:bg-surface-subtle cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Duplicate"
                            disabled={busyId === p.id}
                            onClick={() => void handleDuplicate(p.id)}
                            className="p-1.5 rounded-lg text-on-surface-muted hover:text-on-surface hover:bg-surface-subtle cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Delete"
                            onClick={() => setConfirmDeleteId(p.id)}
                            className="p-1.5 rounded-lg text-on-surface-muted hover:text-missing hover:bg-missing-bg/60 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => openProject(p.id, 'project-details')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                    >
                      Open
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-surface-card border border-outline rounded-2xl overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-outline text-xs text-on-surface-muted">
                <tr>
                  <th className="py-3 px-4 font-semibold">Project</th>
                  <th className="py-3 px-4 font-semibold">Type</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Readiness</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {filtered.map((p) => {
                  const stats = computeReadiness(p);
                  const isOwner = user?.uid === p.ownerId;
                  return (
                    <tr key={p.id} className="hover:bg-surface/80">
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => openProject(p.id, 'project-details')}
                          className="font-semibold text-on-surface hover:text-primary text-left cursor-pointer"
                        >
                          {p.name}
                        </button>
                        <div className="text-xs text-on-surface-muted">{p.updatedLabel}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-on-surface-muted whitespace-nowrap">{p.type}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${statusTone(p.status)}`}>
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                        {stats.percentage !== null ? `${stats.percentage}%` : 'Not assessed yet'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {isOwner && (
                          <>
                            <button
                              type="button"
                              disabled={busyId === p.id}
                              onClick={() => void handleDuplicate(p.id)}
                              className="p-1.5 rounded-lg text-on-surface-muted hover:text-on-surface cursor-pointer"
                              title="Duplicate"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(p.id)}
                              className="p-1.5 rounded-lg text-on-surface-muted hover:text-missing cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </WorkspaceLayout>
  );
}
