import type {
  DependencyAnalysisResult,
  DependencyEdgeRecord,
  DependencyNodeRecord,
  RequirementItem,
} from '../types';

/**
 * Pure directed-graph analysis engine for Requirement Dependency Map.
 *
 * Conventions:
 * - Edge `sourceId -> targetId` of type `requires` or `depends_on` means:
 *   `sourceId` depends on `targetId` (so `targetId` is a prerequisite / potential blocker of `sourceId`).
 * - Edge `sourceId -> targetId` of type `blocks` or `conflicts_with` means:
 *   `sourceId` blocks/conflicts with `targetId`.
 * - Unconfirmed AI-suggested edges (`origin === 'ai-suggested' && !confirmed`) are NEVER counted
 *   as approved blockers; they are reported separately in `possibleBlockers`.
 */

function isUnresolvedNode(node: DependencyNodeRecord): boolean {
  return (
    node.status === 'missing' ||
    node.status === 'unclear' ||
    node.status === 'blocked' ||
    (node.nodeType === 'missing_info' && node.status === 'proposed')
  );
}

export function analyzeDependencyGraph(
  nodes: DependencyNodeRecord[],
  edges: DependencyEdgeRecord[]
): DependencyAnalysisResult {
  const nodeMap = new Map<string, DependencyNodeRecord>();
  for (const n of nodes) nodeMap.set(n.id, n);

  // Build adjacency maps for approved edges only
  // prereqs[A] = list of B where A depends on B (or B blocks A)
  const prereqs = new Map<string, Set<string>>();
  // dependents[B] = list of A that depend on B (or are affected/blocked by B)
  const dependents = new Map<string, Set<string>>();
  // possible prereqs from unconfirmed AI-suggested edges
  const possiblePrereqs = new Map<string, Set<string>>();

  for (const n of nodes) {
    prereqs.set(n.id, new Set());
    dependents.set(n.id, new Set());
    possiblePrereqs.set(n.id, new Set());
  }

  for (const e of edges) {
    if (!nodeMap.has(e.sourceId) || !nodeMap.has(e.targetId)) continue;
    const isApproved = e.origin !== 'ai-suggested' || e.confirmed;

    if (!isApproved) {
      if (e.edgeType === 'blocks' || e.edgeType === 'conflicts_with') {
        possiblePrereqs.get(e.targetId)?.add(e.sourceId);
      } else {
        possiblePrereqs.get(e.sourceId)?.add(e.targetId);
      }
      continue;
    }

    if (e.edgeType === 'blocks' || e.edgeType === 'conflicts_with') {
      prereqs.get(e.targetId)?.add(e.sourceId);
      dependents.get(e.sourceId)?.add(e.targetId);
    } else if (e.edgeType === 'affects') {
      dependents.get(e.sourceId)?.add(e.targetId);
    } else {
      // requires / depends_on: source depends on target
      prereqs.get(e.sourceId)?.add(e.targetId);
      dependents.get(e.targetId)?.add(e.sourceId);
    }
  }

  // Cycle detection using DFS with recursion stack (prevents infinite loops)
  const cycles: string[][] = [];
  const cycleKeys = new Set<string>();
  const color = new Map<string, 0 | 1 | 2>(); // 0 unvisited, 1 visiting, 2 done
  const stack: string[] = [];

  function dfsCycle(id: string) {
    color.set(id, 1);
    stack.push(id);
    for (const next of prereqs.get(id) || []) {
      const c = color.get(next) || 0;
      if (c === 1) {
        const startIdx = stack.indexOf(next);
        if (startIdx !== -1) {
          const cycle = [...stack.slice(startIdx), next];
          const key = [...stack.slice(startIdx)].sort().join('->');
          if (!cycleKeys.has(key)) {
            cycleKeys.add(key);
            cycles.push(cycle);
          }
        }
      } else if (c === 0) {
        dfsCycle(next);
      }
    }
    stack.pop();
    color.set(id, 2);
  }

  for (const n of nodes) {
    if ((color.get(n.id) || 0) === 0) {
      dfsCycle(n.id);
    }
  }

  // Compute direct & indirect blockers for every node (BFS with visited tracking)
  const directBlockers: Record<string, string[]> = {};
  const indirectBlockers: Record<string, string[]> = {};
  const possibleBlockers: Record<string, string[]> = {};
  const affectedBy: Record<string, string[]> = {};
  const blockedSet = new Set<string>();

  for (const n of nodes) {
    const directSet = new Set<string>();
    const directList = prereqs.get(n.id) || new Set();
    for (const pId of directList) {
      const pNode = nodeMap.get(pId);
      if (pNode && isUnresolvedNode(pNode)) {
        directSet.add(pId);
      }
    }
    directBlockers[n.id] = Array.from(directSet);

    // Traverse all upstream prerequisites safely with visited set
    const visited = new Set<string>([n.id]);
    const queue = Array.from(directList);
    const indirectSet = new Set<string>();

    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (visited.has(curr)) continue;
      visited.add(curr);
      const cNode = nodeMap.get(curr);
      if (cNode && isUnresolvedNode(cNode) && !directSet.has(curr)) {
        indirectSet.add(curr);
      }
      for (const next of prereqs.get(curr) || []) {
        if (!visited.has(next)) queue.push(next);
      }
    }
    indirectBlockers[n.id] = Array.from(indirectSet);

    if (directSet.size > 0 || indirectSet.size > 0) {
      blockedSet.add(n.id);
    }

    // Possible blockers from unconfirmed AI-suggested edges
    const possSet = new Set<string>();
    for (const pId of possiblePrereqs.get(n.id) || []) {
      const pNode = nodeMap.get(pId);
      if (pNode && isUnresolvedNode(pNode)) {
        possSet.add(pId);
      }
    }
    possibleBlockers[n.id] = Array.from(possSet);

    // Downstream affected nodes (BFS with visited set)
    const depVisited = new Set<string>([n.id]);
    const depQueue = Array.from(dependents.get(n.id) || []);
    const affectedList: string[] = [];
    while (depQueue.length > 0) {
      const curr = depQueue.shift()!;
      if (depVisited.has(curr)) continue;
      depVisited.add(curr);
      affectedList.push(curr);
      for (const next of dependents.get(curr) || []) {
        if (!depVisited.has(next)) depQueue.push(next);
      }
    }
    affectedBy[n.id] = affectedList;
  }

  const unresolvedDecisionIds = nodes
    .filter((n) => (n.nodeType === 'decision' || n.nodeType === 'missing_info') && isUnresolvedNode(n))
    .map((n) => n.id);

  const missingPrerequisiteIds = nodes
    .filter((n) => n.status === 'missing')
    .map((n) => n.id);

  return {
    directBlockers,
    indirectBlockers,
    affectedBy,
    possibleBlockers,
    cycles,
    blockedNodeIds: Array.from(blockedSet),
    unresolvedDecisionIds,
    missingPrerequisiteIds,
  };
}

/**
 * Computes a clean layered grid layout for nodes so auto-layout and reset layout
 * never overlap or stack on top of each other.
 */
export function computeAutoLayout(
  nodes: DependencyNodeRecord[],
  edges: DependencyEdgeRecord[]
): DependencyNodeRecord[] {
  const columns: Record<string, DependencyNodeRecord[]> = {
    project: [],
    confirmed: [],
    proposed: [],
    unclear: [],
    missing: [],
    blocked: [],
    excluded: [],
  };

  const analysis = analyzeDependencyGraph(nodes, edges);
  const blockedSet = new Set(analysis.blockedNodeIds);

  for (const n of nodes) {
    if (n.nodeType === 'project') {
      columns.project.push(n);
    } else if (n.status === 'excluded') {
      columns.excluded.push(n);
    } else if (n.status === 'missing') {
      columns.missing.push(n);
    } else if (blockedSet.has(n.id) || n.status === 'blocked') {
      columns.blocked.push(n);
    } else if (n.status === 'unclear') {
      columns.unclear.push(n);
    } else if (n.status === 'proposed') {
      columns.proposed.push(n);
    } else {
      columns.confirmed.push(n);
    }
  }

  const orderedCols = [
    columns.project,
    columns.missing,
    columns.unclear,
    columns.blocked,
    columns.confirmed,
    columns.proposed,
    columns.excluded,
  ].filter((c) => c.length > 0);

  const xSpacing = 290;
  const ySpacing = 124;
  const positioned = new Map<string, { x: number; y: number }>();

  orderedCols.forEach((col, colIdx) => {
    col.forEach((node, rowIdx) => {
      positioned.set(node.id, {
        x: 60 + colIdx * xSpacing,
        y: 60 + rowIdx * ySpacing,
      });
    });
  });

  return nodes.map((n) => {
    const pos = positioned.get(n.id);
    return pos ? { ...n, x: pos.x, y: pos.y } : n;
  });
}

/**
 * Generates deterministic initial nodes and prerequisite edges from an analyzed project.
 * AI-inferred edges are kept separate and always labeled `origin: 'ai-suggested', confirmed: false`.
 */
export function buildDeterministicDependencyGraph(params: {
  projectId: string;
  ownerId: string;
  projectName: string;
  requirements: RequirementItem[];
  clarificationByReqId?: Map<string, string>;
}): { nodes: DependencyNodeRecord[]; edges: DependencyEdgeRecord[] } {
  const now = Date.now();
  const nodes: DependencyNodeRecord[] = [
    {
      id: `node-project-${params.projectId}`.slice(0, 120),
      projectId: params.projectId,
      ownerId: params.ownerId,
      refId: params.projectId,
      label: params.projectName || 'Project Root',
      description: 'Top-level project scope connecting all extracted requirements and decisions.',
      nodeType: 'project',
      status: 'confirmed',
      quote: '',
      clarificationQuestion: '',
      x: 60,
      y: 220,
      source: 'project',
      updatedAt: now,
    },
  ];

  const reqNodeId = (reqId: string) => `node-req-${reqId}`.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);

  for (const r of params.requirements) {
    const nodeType: DependencyNodeRecord['nodeType'] =
      r.classification === 'missing'
        ? 'missing_info'
        : /payment|stripe|razorpay|api|webhook|calendar|email|oauth/i.test(r.title)
          ? 'integration'
          : r.category === 'Deliverables'
            ? 'deliverable'
            : r.category === 'Deadline' || r.category === 'Responsibilities'
              ? 'decision'
              : 'requirement';

    nodes.push({
      id: reqNodeId(r.id),
      projectId: params.projectId,
      ownerId: params.ownerId,
      refId: r.id,
      label: r.title.slice(0, 120),
      description: r.explanation || r.evidenceContext || '',
      nodeType,
      status: r.classification,
      quote: r.quote || '',
      clarificationQuestion: params.clarificationByReqId?.get(r.id) || '',
      x: 0,
      y: 0,
      source: 'project',
      updatedAt: now,
    });
  }

  const edges: DependencyEdgeRecord[] = [];
  const rootId = nodes[0].id;
  const edgeKeys = new Set<string>();
  const addEdge = (
    sourceId: string,
    targetId: string,
    edgeType: DependencyEdgeRecord['edgeType'],
    label: string,
    origin: DependencyEdgeRecord['origin'],
    confirmed: boolean
  ) => {
    if (sourceId === targetId) return;
    const key = `${sourceId}->${targetId}:${edgeType}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    edges.push({
      id: `edge-${edgeKeys.size}-${sourceId.slice(-6)}-${targetId.slice(-6)}`.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120),
      projectId: params.projectId,
      ownerId: params.ownerId,
      sourceId,
      targetId,
      edgeType,
      label,
      origin,
      confirmed,
      updatedAt: now,
    });
  };

  // Connect confirmed/missing/unclear core items gently to project root only when no stronger prerequisite exists
  for (const r of params.requirements) {
    if (r.classification === 'missing' || r.classification === 'unclear') {
      addEdge(rootId, reqNodeId(r.id), 'depends_on', 'needs decision', 'deterministic', true);
    }
  }

  // Domain-safe deterministic dependency rules (e.g., checkout/deposit depends on payment config; booking depends on confirmation rule; launch depends on deadline)
  const findMatches = (re: RegExp) =>
    params.requirements.filter((r) => re.test(`${r.title} ${r.explanation}`));

  const paymentPrereqs = findMatches(/payment|deposit|gateway|checkout|billing|stripe|razorpay/i);
  const bookingItems = findMatches(/book|appointment|slot|schedule|reserv/i);
  const approvalRules = findMatches(/confirm|approval|pending|staff/i);
  const launchItems = findMatches(/launch|deploy|deadline|timeline|go live/i);
  const contentItems = findMatches(/photo|image|content|copy|bio|gallery/i);

  // Payment/deposit unresolved items block checkout/booking if both exist
  for (const p of paymentPrereqs) {
    if (p.classification === 'excluded') continue;
    for (const b of bookingItems) {
      if (b.id !== p.id && b.classification !== 'excluded' && /deposit|checkout|paid/i.test(p.title)) {
        addEdge(reqNodeId(b.id), reqNodeId(p.id), 'depends_on', 'deposit rule', 'deterministic', true);
      }
    }
  }

  // Booking items depend on booking confirmation rule decisions
  for (const b of bookingItems) {
    if (b.classification === 'excluded') continue;
    for (const a of approvalRules) {
      if (a.id !== b.id && a.classification !== 'excluded' && (a.classification === 'missing' || a.classification === 'unclear')) {
        addEdge(reqNodeId(b.id), reqNodeId(a.id), 'depends_on', 'confirmation rule', 'deterministic', true);
      }
    }
  }

  // Gallery/pages depend on content ownership
  const galleryItems = findMatches(/gallery|portfolio|services|page/i);
  for (const g of galleryItems) {
    for (const c of contentItems) {
      if (c.id !== g.id && (c.classification === 'missing' || c.classification === 'unclear')) {
        addEdge(reqNodeId(g.id), reqNodeId(c.id), 'depends_on', 'requires content', 'deterministic', true);
      }
    }
  }

  // Project root depends on unresolved launch deadline
  for (const l of launchItems) {
    if (l.classification === 'missing' || l.classification === 'unclear') {
      addEdge(rootId, reqNodeId(l.id), 'depends_on', 'target launch', 'deterministic', true);
    }
  }

  const laidOut = computeAutoLayout(nodes, edges);
  return { nodes: laidOut, edges };
}
