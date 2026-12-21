import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  Scale,
  FileText,
  FolderOpen,
  FilePlus2,
} from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { useApp } from '../context/AppContext';
import { computeReadiness } from '../lib/readiness';

type DetailTab = 'request' | 'requirements' | 'clarifications' | 'decisions' | 'brief';

export function ProjectDetailsScreen() {
  const { activeProject, navigate, setActiveScenarioId } = useApp();
  const [tab, setTab] = useState<DetailTab>('request');

  if (!activeProject) {
    return (
      <WorkspaceLayout breadcrumb="Project Details">
        <div className="p-12 rounded-3xl bg-surface-card border border-outline text-center max-w-xl mx-auto">
          <FolderOpen className="w-9 h-9 text-primary mx-auto mb-3 opacity-80" />
          <h1 className="font-display font-bold text-xl text-navy">No project selected</h1>
          <p className="mt-1.5 text-sm text-on-surface-muted">
            Select a project from your dashboard or create a new project to view its details.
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

  const stats = computeReadiness(activeProject);
  const hasConflict = stats.conflictCount > 0;

  return (
    <WorkspaceLayout
      breadcrumb="Project Details"
      headerRight={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('history')}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-outline bg-surface-card text-xs font-semibold text-on-surface hover:bg-surface-subtle cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            All Projects
          </button>
          <button
            type="button"
            onClick={() => navigate(hasConflict ? 'conflicts' : 'brief')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-teal cursor-pointer whitespace-nowrap"
          >
            {hasConflict ? <Scale className="w-3.5 h-3.5" /> : <FileText className="w-3.5 h-3.5" />}
            {hasConflict ? 'Resolve Conflict' : 'Open Brief'}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-6 br-fade-up">
        {/* Header Card */}
        <div className="p-6 rounded-2xl bg-surface-card border border-outline flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-on-surface-muted mb-1.5">
              <span
                className={`px-2 py-0.5 rounded-full font-semibold ${
                  hasConflict
                    ? 'bg-conflict-bg text-on-conflict-bg'
                    : activeProject.status === 'Brief Ready'
                      ? 'bg-confirmed-bg text-on-confirmed-bg'
                      : 'bg-unclear-bg text-on-unclear-bg'
                }`}
              >
                {activeProject.status}
              </span>
              <span>·</span>
              <span>{activeProject.type}</span>
              <span>·</span>
              <span>{activeProject.updatedLabel}</span>
            </div>
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-on-surface tracking-tight">
              {activeProject.name}
            </h1>
            <p className="mt-1 text-xs text-on-surface-muted">
              Client: {activeProject.senderName} · Readiness:{' '}
              <strong className="text-on-surface tabular-nums">
                {stats.notAssessed ? 'Not assessed yet' : `${stats.percentage}% (${stats.resolvedCount}/${stats.totalIdentified})`}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('analysis')}
              className="px-4 py-2 rounded-xl border border-outline bg-surface text-xs font-semibold hover:bg-surface-subtle cursor-pointer"
            >
              Evidence Workspace
            </button>
            <button
              type="button"
              onClick={() => navigate('requirement-map')}
              className="px-4 py-2 rounded-xl border border-outline bg-surface-card text-xs font-semibold text-navy hover:border-primary/40 cursor-pointer"
            >
              Requirement Map
            </button>
            <button
              type="button"
              onClick={() => navigate('readiness')}
              className="px-4 py-2 rounded-xl bg-mint-soft border border-mint-accent text-xs font-semibold text-on-mint-accent hover:border-primary cursor-pointer"
            >
              Readiness Breakdown
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-2xl bg-surface-subtle w-fit max-w-full overflow-x-auto">
          {([
            { id: 'request', label: 'Original Request' },
            { id: 'requirements', label: `Requirements (${activeProject.requirements.length})` },
            { id: 'clarifications', label: `Clarifications (${activeProject.clarifications.length})` },
            { id: 'decisions', label: `IntentTwin (${activeProject.scenarios.length})` },
            { id: 'brief', label: 'Project Brief' },
          ] as const).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tab === item.id
                  ? 'bg-surface-card text-primary shadow-xs'
                  : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="p-6 rounded-2xl bg-surface-card border border-outline">
          {tab === 'request' && (
            <div>
              <h2 className="font-display font-bold text-lg text-on-surface mb-3">Original Client Request</h2>
              <p className="text-sm text-on-surface leading-7 whitespace-pre-line max-w-3xl">
                {activeProject.clientMessage}
              </p>
            </div>
          )}

          {tab === 'requirements' && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-lg text-on-surface">
                  Extracted Requirements ({activeProject.requirements.length})
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('analysis')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  Open in Analysis Dashboard <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              {activeProject.requirements.length === 0 ? (
                <p className="text-sm text-on-surface-muted">No requirements extracted yet.</p>
              ) : (
                <div className="flex flex-col divide-y divide-outline">
                  {activeProject.requirements.map((r) => (
                    <div key={r.id} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-semibold text-on-surface">{r.title}</div>
                        <div className="text-xs text-on-surface-muted mt-0.5">{r.category}</div>
                      </div>
                      <span className="text-xs font-semibold capitalize text-on-surface-muted">{r.classification}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'clarifications' && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-lg text-on-surface">
                  Clarification Questions ({activeProject.clarifications.length})
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('clarification')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  Open Clarification Center <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              {activeProject.clarifications.length === 0 ? (
                <p className="text-sm text-on-surface-muted">No clarification questions yet.</p>
              ) : (
                <div className="flex flex-col divide-y divide-outline">
                  {activeProject.clarifications.map((q) => (
                    <div key={q.id} className="py-3 flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-on-surface">{q.question}</div>
                        {q.answered && (
                          <div className="text-xs text-on-confirmed-bg mt-1">Answer: {q.answer}</div>
                        )}
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
                          q.answered ? 'bg-confirmed-bg text-on-confirmed-bg' : 'bg-unclear-bg text-on-unclear-bg'
                        }`}
                      >
                        {q.answered ? 'Answered' : 'Pending'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'decisions' && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-lg text-on-surface">
                  IntentTwin Decisions ({activeProject.scenarios.length} Scenarios)
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('intenttwin')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  Open IntentTwin <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              {activeProject.scenarios.length === 0 ? (
                <p className="text-sm text-on-surface-muted">No IntentTwin scenarios created yet.</p>
              ) : (
                <div className="flex flex-col divide-y divide-outline">
                  {activeProject.scenarios.map((s) => {
                    const isConflict =
                      s.revealed && s.clientAnswer && s.devAnswer && s.clientAnswer !== s.devAnswer && !s.resolved;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setActiveScenarioId(s.id);
                          navigate(isConflict ? 'conflicts' : 'intenttwin');
                        }}
                        className="py-3 flex items-center justify-between gap-4 text-left hover:opacity-80 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-on-surface">{s.question}</div>
                          <div className="text-xs text-on-surface-muted mt-0.5">{s.category}</div>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
                            isConflict
                              ? 'bg-conflict-bg text-on-conflict-bg'
                              : s.resolved
                                ? 'bg-confirmed-bg text-on-confirmed-bg'
                                : 'bg-surface-subtle text-on-surface-muted'
                          }`}
                        >
                          {isConflict && <AlertTriangle className="w-3 h-3" />}
                          {s.resolved && <CheckCircle2 className="w-3 h-3" />}
                          {isConflict ? 'Conflict Detected' : s.resolved ? 'Approved' : 'Pending Review'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'brief' && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-lg text-on-surface">
                  Project Brief ({activeProject.briefSections.length} sections)
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('brief')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  Open Editable Brief <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              {activeProject.briefSections.length === 0 ? (
                <p className="text-sm text-on-surface-muted">No brief sections yet.</p>
              ) : (
                <div className="flex flex-col gap-4">
                  {activeProject.briefSections.slice(0, 4).map((sec) => (
                    <div key={sec.id} className="p-4 rounded-xl bg-surface border border-outline">
                      <div className="font-display font-semibold text-sm text-on-surface">{sec.title}</div>
                      <p className="mt-1 text-xs text-on-surface-muted whitespace-pre-line">{sec.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </WorkspaceLayout>
  );
}
