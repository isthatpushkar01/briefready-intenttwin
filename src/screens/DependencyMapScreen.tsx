import {ReviewDialog} from '../components/ReviewDialog';
import {proposal} from '../lib/releaseChecks';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  MarkerType,
  type Connection,
  type Edge,
  type Node,
  type OnNodesChange,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Network,
  Sparkles,
  Save,
  LayoutGrid,
  List,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  Download,
  Search,
  Loader2,
  FilePlus2,
  RefreshCw,
} from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { ActionButton, EmptyStateIllustration } from '../components/MotionPrimitives';
import { useApp } from '../context/AppContext';
import { authenticatedFetch, parseApiErrorResponse } from '../lib/apiClient';
import {
  analyzeDependencyGraph,
  computeAutoLayout,
} from '../lib/dependencyGraph';
import {
  fetchDependencyGraph,
  saveDependencyGraph,
} from '../lib/round3Repo';
import type {
  DependencyEdgeRecord,
  DependencyNodeRecord,
  DependencyNodeStatus,
} from '../types';

const STATUS_STYLE: Record<DependencyNodeStatus, { bg: string; border: string; text: string; label: string }> = {
  confirmed: { bg: '#ECFDF5', border: '#15803D', text: '#14532D', label: 'Confirmed' },
  unclear: { bg: '#FFFBEB', border: '#B45309', text: '#78350F', label: 'Unclear' },
  missing: { bg: '#FEF2F2', border: '#B91C1C', text: '#7F1D1D', label: 'Missing' },
  blocked: { bg: '#FFF7ED', border: '#EA580C', text: '#7C2D12', label: 'Blocked' },
  proposed: { bg: '#EEF2FF', border: '#6366F1', text: '#312E81', label: 'AI Suggested' },
  excluded: { bg: '#F1F5F9', border: '#64748B', text: '#334155', label: 'Excluded' },
};

export function DependencyMapScreen() {
  const {
    activeProject,
    navigate,
    reloadProjects,
    showToast,
  } = useApp();

  const [nodes, setNodes] = useState<DependencyNodeRecord[]>([]);
  const [edges, setEdges] = useState<DependencyEdgeRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [decisionId,setDecisionId]=useState('');
  const [answer,setAnswer]=useState('');
  const [preview,setPreview]=useState('');
  const [problem,setProblem]=useState('');
  const [resolvingNodeId, setResolvingNodeId] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'canvas' | 'list'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'list' : 'canvas'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'blocked' | DependencyNodeStatus>('all');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const projectId = activeProject?.id || null;

  const loadGraph = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setLoadError(null);
    try {
      const saved = await fetchDependencyGraph(projectId);
      setNodes(saved.nodes);
      setEdges(saved.edges);
      setHasUnsavedChanges(false);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load saved dependency map.');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    setNodes([]);
    setEdges([]);
    setSelectedNodeId(null);
    setHasUnsavedChanges(false);
    setLoadError(null);
    setSearchQuery('');
    setStatusFilter('all');
    if (!projectId) return;
    let cancelled = false;
    setLoading(true);
    fetchDependencyGraph(projectId)
      .then((saved) => {
        if (cancelled) return;
        setNodes(saved.nodes);
        setEdges(saved.edges);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'Unable to load saved dependency map.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const analysis = useMemo(() => analyzeDependencyGraph(nodes, edges), [nodes, edges]);
  const blockedSet = useMemo(() => new Set(analysis.blockedNodeIds), [analysis]);

  const filteredNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return nodes.filter((n) => {
      if (statusFilter === 'blocked' && !blockedSet.has(n.id)) return false;
      if (statusFilter !== 'all' && statusFilter !== 'blocked' && n.status !== statusFilter) return false;
      if (q && !n.label.toLowerCase().includes(q) && !n.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [nodes, searchQuery, statusFilter, blockedSet]);

  const flowNodes: Node[] = useMemo(() => {
    return filteredNodes.map((n) => {
      const isBlocked = blockedSet.has(n.id) && n.status !== 'missing';
      const st = STATUS_STYLE[isBlocked ? 'blocked' : n.status];
      const isSelected = selectedNodeId === n.id;
      return {
        id: n.id,
        position: { x: n.x, y: n.y },
        measured: {width:220,height:80},
        data: {
          label: (
            <div className="text-left leading-tight">
              <div className="text-[10px] font-bold uppercase tracking-wide opacity-80">
                {n.nodeType.replace('_', ' ')} · {isBlocked ? 'Blocked' : st.label}
              </div>
              <div className="text-xs font-bold mt-0.5 line-clamp-2">{n.label}</div>
            </div>
          ),
        },
        style: {
          background: st.bg,
          border: `${isSelected ? 3 : 2}px solid ${isSelected ? '#2563EB' : st.border}`,
          color: st.text,
          borderRadius: 14,
          padding: '10px 12px',
          width: 220,
          boxShadow: isSelected ? '0 0 0 3px rgba(37,99,235,0.22)' : '0 2px 6px rgba(7,28,48,0.08)',
        },
      };
    });
  }, [filteredNodes, blockedSet, selectedNodeId]);

  const flowEdges: Edge[] = useMemo(() => {
    const visibleIds = new Set(filteredNodes.map((n) => n.id));
    return edges
      .filter((e) => visibleIds.has(e.sourceId) && visibleIds.has(e.targetId))
      .map((e) => {
        const isAiUnconfirmed = e.origin === 'ai-suggested' && !e.confirmed;
        return {
          id: e.id,
          source: e.sourceId,
          target: e.targetId,
          label: isAiUnconfirmed ? `${e.label} (AI)` : e.label,
          animated: isAiUnconfirmed,
          style: {
            stroke: isAiUnconfirmed ? '#6366F1' : e.edgeType === 'blocks' || e.edgeType === 'conflicts_with' ? '#DC2626' : '#008C7A',
            strokeWidth: isAiUnconfirmed ? 2 : 2,
            strokeDasharray: isAiUnconfirmed ? '6 4' : undefined,
          },
          markerEnd: { type: MarkerType.ArrowClosed },
          labelStyle: { fontSize: 10, fontWeight: 700, fill: '#10243A' },
        };
      });
  }, [edges, filteredNodes]);

  if (!activeProject) {
    return (
      <WorkspaceLayout breadcrumb="Dependency Map">
        <div className="p-12 rounded-3xl bg-surface-card border border-outline text-center max-w-xl mx-auto flex flex-col items-center">
          <EmptyStateIllustration variant="document" />
          <h1 className="font-display font-bold text-xl text-navy mt-4">No project selected</h1>
          <p className="mt-1.5 text-sm text-on-surface-muted">
            Select or create a project to visualize requirement prerequisites and detect blockers.
          </p>
          <ActionButton
            onClick={() => navigate('analyzer')}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4" />
            Analyze First Request
          </ActionButton>
        </div>
      </WorkspaceLayout>
    );
  }

  const mappedRequirements = new Map(
    nodes.filter(n => n.nodeType !== 'project' && n.source === 'project').map(n => [n.refId, n]),
  );
  const staleMap = !loading && nodes.length > 0 && (
    mappedRequirements.size !== activeProject.requirements.length ||
    activeProject.requirements.some(r => {
      const n = mappedRequirements.get(r.id);
      return !n || n.label !== r.title.slice(0, 120) || n.status !== r.classification;
    })
  );

  const handleGenerate = async () => {
    if (generating) return;
    setGenerating(true);
    try {
      const res = await authenticatedFetch(`/api/projects/${activeProject.id}/dependencies/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectName: activeProject.name,
          requirements: activeProject.requirements,
          clarifications: activeProject.clarifications,
        }),
      });
      if (!res.ok) throw await parseApiErrorResponse(res, 'Could not generate dependency map.');
      const data = await res.json();
      await saveDependencyGraph(activeProject.id, activeProject.ownerId, data.nodes || [], data.edges || []);
      setNodes(data.nodes || []);
      setEdges(data.edges || []);
      setHasUnsavedChanges(false);
      showToast(
        `Dependency map generated (${(data.nodes || []).length} nodes, ${data.aiSuggestionsCount || 0} AI-suggested edges).`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to generate dependency map.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await saveDependencyGraph(activeProject.id, activeProject.ownerId, nodes, edges);
      setHasUnsavedChanges(false);
      showToast('Dependency map layout & connections saved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save dependency map.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAutoLayout = () => {
    const laidOut = computeAutoLayout(nodes, edges);
    setNodes(laidOut);
    setHasUnsavedChanges(true);
    showToast('Auto-layout applied — click Save Layout to persist.', 'info');
  };

  const handleNodesChange: OnNodesChange = (changes) => {
    const next = changes.applyTo(flowNodes);
    const byId = new Map(next.map(n=>[n.id,n.position]));
    if(!nodes.some(n=>{
      const pos=byId.get(n.id);
      return pos && (Math.round(pos.x)!==Math.round(n.x)||Math.round(pos.y)!==Math.round(n.y));
    })) return;
    setNodes(prev=>prev.map(n=>{
      const pos=byId.get(n.id);
      return pos?{...n,x:pos.x,y:pos.y}:n;
    }));
    setHasUnsavedChanges(true);
  };

  const handleConnect = (conn: Connection) => {
    if (!conn.source || !conn.target || conn.source === conn.target) return;
    const exists = edges.some((e) => e.sourceId === conn.source && e.targetId === conn.target);
    if (exists) return;
    const newEdge: DependencyEdgeRecord = {
      id: `edge-u-${Date.now().toString(36)}`,
      projectId: activeProject.id,
      ownerId: activeProject.ownerId,
      sourceId: conn.source,
      targetId: conn.target,
      edgeType: 'depends_on',
      label: 'depends on',
      origin: 'user',
      confirmed: true,
      updatedAt: Date.now(),
    };
    setEdges((prev) => [...prev, newEdge]);
    setHasUnsavedChanges(true);
    showToast('Manual dependency added — click Save Layout to persist.');
  };

  const handleConfirmEdge = (edgeId: string) => {
    setEdges((prev) => prev.map((e) => (e.id === edgeId ? { ...e, confirmed: true } : e)));
    setHasUnsavedChanges(true);
    showToast('AI-suggested dependency confirmed — click Save Layout to persist.');
  };

  const handleDeleteEdge = (edgeId: string) => {
    setEdges((prev) => prev.filter((e) => e.id !== edgeId));
    setHasUnsavedChanges(true);
    showToast('Dependency removed — click Save Layout to persist.', 'info');
  };

  const decision=nodes.find(n=>n.id===decisionId);
  const req=activeProject.requirements.find(r=>r.id===decision?.refId);
  const questionRecord=activeProject.clarifications.find(q=>q.relatedReqId===req?.id && !q.answered);
  const question=questionRecord?.question || (/payment gateway/i.test(req?.title||'')?'Which payment gateway should the project use?':
    decision?.clarificationQuestion || 'What should the project deliver for '+req?.title+'?');
  const resolve=async()=>{
    if(!decision||!req||resolvingNodeId) return;
    try{
      setProblem('');
      const proposed=proposal(req.title,answer);
      if(preview!==proposed.text){setPreview(proposed.text);return}
      setResolvingNodeId(decision.id);
      const next=nodes.map(n=>n.refId===req.id?{...n,status:'confirmed' as const,label:preview.slice(0,140),
        description:preview,quote:proposed.answer,clarificationQuestion:''}:n);
      await saveDependencyGraph(activeProject.id,activeProject.ownerId,next,edges,
        {req,answer:proposed.answer,question,qid:questionRecord?.id,confirmed:true});
      setNodes(next);setHasUnsavedChanges(false);setDecisionId('');
      await reloadProjects();
      showToast('Decision recorded. Brief and blockers updated.');
    }catch(e){setProblem(e instanceof Error?e.message:'Unable to save the decision.')}
    finally{setResolvingNodeId(null)}
  };

  const handleExportJson = () => {
    const payload = JSON.stringify({ project: activeProject.name, nodes, edges, analysis }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-dependency-map.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;
  const nodeLabel = (id: string) => nodes.find((n) => n.id === id)?.label || id;

  return (
    <WorkspaceLayout
      breadcrumb="Dependency Map"
      headerRight={
        <div className="flex items-center gap-2">
          {hasUnsavedChanges && (
            <span className="hidden md:inline-flex text-[11px] font-semibold text-unclear whitespace-nowrap">
              Unsaved changes
            </span>
          )}
          <button
            type="button"
            disabled={nodes.length === 0}
            onClick={handleExportJson}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-outline bg-surface-card text-xs font-semibold text-navy cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" /> Export
          </button>
          <ActionButton
            disabled={saving || nodes.length === 0}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-navy text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Layout'}
          </ActionButton>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-display font-bold text-primary mb-1">
              <Network className="w-3.5 h-3.5" />
              <span>Dependency Map · {activeProject.name}</span>
            </div>
            <h1 className="font-display font-extrabold text-[clamp(1.6rem,3vw,2.1rem)] text-navy tracking-tight">
              Requirement Dependency Map
            </h1>
            <p className="mt-1 text-sm text-on-surface-muted">
              Visualize prerequisites, detect blockers &amp; cycles. Dashed purple edges are <strong>AI-suggested</strong> and never count as blockers until confirmed.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 rounded-xl bg-surface-subtle border border-outline">
              <button
                type="button"
                onClick={() => setViewMode('canvas')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  viewMode === 'canvas' ? 'bg-surface-card text-navy shadow-xs' : 'text-on-surface-muted'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" /> Map
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  viewMode === 'list' ? 'bg-surface-card text-navy shadow-xs' : 'text-on-surface-muted'
                }`}
              >
                <List className="w-3.5 h-3.5" /> List
              </button>
            </div>
            <button
              type="button"
              onClick={handleAutoLayout}
              disabled={nodes.length === 0}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-outline bg-surface-card text-xs font-semibold text-navy cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Auto-layout
            </button>
            <ActionButton
              disabled={generating}
              onClick={() => void handleGenerate()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              {generating ? 'Generating...' : nodes.length ? 'Regenerate Map' : 'Generate Map'}
            </ActionButton>
          </div>
        </div>

        {staleMap && (
          <p role="status" className="rounded-xl border border-unclear/40 bg-unclear-bg p-3 text-sm text-on-unclear-bg">
            This saved map differs from the current requirements. Blocker counts reflect the saved map.
            Export it before using Regenerate Map to replace its layout and links.
          </p>
        )}

        {/* Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-surface-card border border-outline">
            <div className="text-[11px] font-semibold text-on-surface-muted">Blocked Requirements</div>
            <div className="text-xl font-extrabold text-orange-600 tabular-nums mt-0.5">
              {analysis.blockedNodeIds.length}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-surface-card border border-outline">
            <div className="text-[11px] font-semibold text-on-surface-muted">Missing Prerequisites</div>
            <div className="text-xl font-extrabold text-missing tabular-nums mt-0.5">
              {analysis.missingPrerequisiteIds.length}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-surface-card border border-outline">
            <div className="text-[11px] font-semibold text-on-surface-muted">Unconfirmed AI Edges</div>
            <div className="text-xl font-extrabold text-indigo-600 tabular-nums mt-0.5">
              {edges.filter((e) => e.origin === 'ai-suggested' && !e.confirmed).length}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-surface-card border border-outline">
            <div className="text-[11px] font-semibold text-on-surface-muted">Circular Dependencies</div>
            <div className={`text-xl font-extrabold tabular-nums mt-0.5 ${analysis.cycles.length ? 'text-missing' : 'text-confirmed'}`}>
              {analysis.cycles.length}
            </div>
          </div>
        </div>

        {analysis.cycles.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-missing-bg/60 border border-missing/30 text-xs text-missing flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              <strong>Circular dependency detected:</strong>{' '}
              {analysis.cycles[0].map((id) => nodeLabel(id)).join(' → ')}
            </span>
          </div>
        )}

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search nodes..."
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-outline bg-surface-card text-xs"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'blocked' | DependencyNodeStatus)}
            className="px-3 py-2 rounded-xl border border-outline bg-surface-card text-xs font-semibold text-navy"
          >
            <option value="all">All Nodes</option>
            <option value="blocked">Blocked Only</option>
            <option value="missing">Missing</option>
            <option value="unclear">Unclear</option>
            <option value="confirmed">Confirmed</option>
            <option value="excluded">Excluded</option>
          </select>
        </div>

        {loadError && (
          <div role="alert" className="p-3.5 rounded-2xl bg-missing-bg border border-missing/35 text-xs text-on-missing-bg flex flex-wrap items-center justify-between gap-2">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={() => void loadGraph()}
              className="px-3 py-1 rounded-lg bg-missing text-white font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="p-10 rounded-2xl bg-surface-card border border-outline flex items-center justify-center gap-2 text-sm text-on-surface-muted">
            <Loader2 className="w-4 h-4 animate-spin text-primary" /> Loading dependency map...
          </div>
        ) : nodes.length === 0 ? (
          <div className="p-12 rounded-2xl bg-surface-card border border-outline text-center">
            <p className="text-sm text-on-surface-muted">
              No dependency map generated yet. Click <strong>Generate Map</strong> to analyze prerequisites from your project requirements.
            </p>
          </div>
        ) : (
          <div className="grid lg:grid-cols-12 gap-5 items-start">
            {/* Map or Accessible List View */}
            <div className={selectedNode ? 'lg:col-span-8' : 'lg:col-span-12'}>
              {viewMode === 'canvas' ? (
                <div className="h-[540px] rounded-2xl border border-outline bg-surface-card overflow-hidden">
                  <ReactFlow
                    nodes={flowNodes}
                    edges={flowEdges}
                    onNodesChange={handleNodesChange}
                    onConnect={handleConnect}
                    onNodeClick={(_e, node) => setSelectedNodeId(node.id)}
                    fitView
                  >
                    <Background />
                    <Controls />
                    <MiniMap pannable zoomable />
                  </ReactFlow>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {filteredNodes.map((n) => {
                    const isBlocked = blockedSet.has(n.id) && n.status !== 'missing';
                    const dBlockers = analysis.directBlockers[n.id] || [];
                    const iBlockers = analysis.indirectBlockers[n.id] || [];
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => setSelectedNodeId(n.id)}
                        className={`p-4 rounded-2xl bg-surface-card border text-left transition-colors cursor-pointer ${
                          selectedNodeId === n.id ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-outline hover:border-primary/40'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-display font-bold text-sm text-navy">{n.label}</span>
                          <span className="px-2 py-0.5 rounded-md bg-surface-subtle border border-outline text-[10px] font-bold uppercase text-navy">
                            {isBlocked ? 'blocked' : n.status}
                          </span>
                        </div>
                        {(dBlockers.length > 0 || iBlockers.length > 0) && (
                          <div className="text-[11px] text-orange-700 mt-1">
                            Direct blockers: {dBlockers.length} · Indirect: {iBlockers.length}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Node Detail & Edge Review Panel */}
            {selectedNode && (
              <div className="lg:col-span-4 p-5 rounded-2xl bg-surface-card border border-outline flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-bold uppercase text-primary">
                      {selectedNode.nodeType.replace('_', ' ')} · {selectedNode.status}
                    </div>
                    <h2 className="font-display font-bold text-base text-navy mt-0.5">
                      {selectedNode.label}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedNodeId(null)}
                    className="text-xs font-semibold text-on-surface-muted hover:text-navy cursor-pointer"
                  >
                    Close
                  </button>
                </div>

                {selectedNode.description && (
                  <p className="text-xs text-on-surface-muted">{selectedNode.description}</p>
                )}

                {selectedNode.quote && (
                  <blockquote className="text-xs italic border-l-2 border-primary/40 pl-2.5 text-on-surface-muted">
                    &ldquo;{selectedNode.quote}&rdquo;
                  </blockquote>
                )}

                {selectedNode.clarificationQuestion && (
                  <div className="p-2.5 rounded-xl bg-unclear-bg/50 border border-unclear/30 text-xs text-on-unclear-bg">
                    <strong>Clarification:</strong> {selectedNode.clarificationQuestion}
                  </div>
                )}

                {(selectedNode.status === 'missing' || selectedNode.status === 'unclear') &&
                  selectedNode.nodeType !== 'project' && (
                    <ActionButton
                      disabled={resolvingNodeId === selectedNode.id}
                      onClick={() => {
                        const r=activeProject.requirements.find(x=>x.id===selectedNode.refId);
                        if(!r||!['unclear','missing'].includes(r.classification)){showToast('Refresh the map to load the latest requirement.','error');return}
                        setAnswer('');setPreview('');setProblem('');setDecisionId(selectedNode.id)
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-confirmed text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {resolvingNodeId === selectedNode.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      {resolvingNodeId === selectedNode.id ? 'Updating...' : 'Resolve Decision'}
                    </ActionButton>
                  )}

                {/* Blockers */}
                <div className="pt-2 border-t border-outline text-xs space-y-2">
                  <div>
                    <strong className="text-navy">Direct blockers:</strong>{' '}
                    {(analysis.directBlockers[selectedNode.id] || []).length === 0
                      ? 'None'
                      : (analysis.directBlockers[selectedNode.id] || []).map(nodeLabel).join(', ')}
                  </div>
                  <div>
                    <strong className="text-navy">Indirect blockers:</strong>{' '}
                    {(analysis.indirectBlockers[selectedNode.id] || []).length === 0
                      ? 'None'
                      : (analysis.indirectBlockers[selectedNode.id] || []).map(nodeLabel).join(', ')}
                  </div>
                  <div>
                    <strong className="text-navy">Possible AI-suggested blockers:</strong>{' '}
                    {(analysis.possibleBlockers[selectedNode.id] || []).length === 0
                      ? 'None'
                      : (analysis.possibleBlockers[selectedNode.id] || []).map(nodeLabel).join(', ')}
                  </div>
                  <div>
                    <strong className="text-navy">Affected downstream:</strong>{' '}
                    {(analysis.affectedBy[selectedNode.id] || []).length === 0
                      ? 'None'
                      : (analysis.affectedBy[selectedNode.id] || []).map(nodeLabel).join(', ')}
                  </div>
                </div>

                {/* Connected Edges */}
                <div className="pt-2 border-t border-outline flex flex-col gap-1.5">
                  <div className="text-xs font-bold text-navy">Connected Dependencies</div>
                  {edges
                    .filter((e) => e.sourceId === selectedNode.id || e.targetId === selectedNode.id)
                    .map((e) => (
                      <div key={e.id} className="p-2 rounded-xl bg-surface border border-outline text-[11px] flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-navy truncate">
                            {nodeLabel(e.sourceId)} → {nodeLabel(e.targetId)}
                          </div>
                          <div className="text-on-surface-muted">
                            {e.edgeType.replace('_', ' ')} · {e.origin}
                            {e.origin === 'ai-suggested' && !e.confirmed ? ' (unconfirmed)' : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {e.origin === 'ai-suggested' && !e.confirmed && (
                            <button
                              type="button"
                              onClick={() => handleConfirmEdge(e.id)}
                              className="px-2 py-1 rounded bg-primary text-white font-bold cursor-pointer"
                            >
                              Confirm
                            </button>
                          )}
                          <button
                            type="button"
                            aria-label="Remove dependency"
                            onClick={() => handleDeleteEdge(e.id)}
                            className="p-1 text-on-surface-muted hover:text-missing cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      {decision && req && <ReviewDialog title="Resolve Decision" busy={!!resolvingNodeId} error={problem}
        action={preview?'Confirm decision':'Review answer'} cancel={()=>setDecisionId('')} save={resolve}>
        <strong>{req.title}</strong>
        <blockquote>{req.quote || 'No original quote for this decision.'}</blockquote>
        <details><summary>Original client request</summary>{activeProject.clientMessage}</details>
        <label>{question}<textarea value={answer} required maxLength={1000} onChange={e=>{setAnswer(e.target.value);setPreview('');setProblem('')}}
          className="mt-2 block w-full p-3 border rounded-xl bg-surface-subtle" /></label>
        {preview && <p aria-live="polite">Proposed requirement (user clarification) — {preview}</p>}
      </ReviewDialog>}
    </WorkspaceLayout>
  );
}
