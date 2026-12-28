import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { generateSafeId } from './readiness';
import type {
  AcceptanceCriterionRecord,
  ActivityHistoryRecord,
  ClarificationQuestion,
  DependencyEdgeRecord,
  DependencyNodeRecord,
  ProjectVersionRecord,
  RequirementItem,
  ScopeChangeItem,
  ScopeComparisonMode,
  ScopeComparisonRecord,
  TestCaseRecord,
  TestExecutionStatus,
} from '../types';

function toMs(val: unknown): number {
  if (!val) return Date.now();
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'object' && val !== null && 'toMillis' in val) {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === 'number') return val;
  return Date.now();
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

// ─── Activity History ────────────────────────────────────────────────────────

export async function logProjectActivity(params: {
  projectId: string;
  ownerId: string;
  actorUid: string;
  actorName: string;
  action: string;
  details: string;
  module: ActivityHistoryRecord['module'];
}): Promise<void> {
  try {
    const id = generateSafeId('act');
    const ref = doc(db, 'projects', params.projectId, 'activity_history', id);
    await setDoc(ref, {
      id,
      projectId: params.projectId,
      ownerId: params.ownerId,
      actorUid: params.actorUid,
      actorName: (params.actorName || 'User').slice(0, 120),
      action: params.action.slice(0, 160),
      details: params.details.slice(0, 600),
      module: params.module,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Activity logging should never block primary user actions
  }
}

export async function fetchProjectActivity(projectId: string): Promise<ActivityHistoryRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'projects', projectId, 'activity_history'), orderBy('createdAt', 'desc'), limit(50))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        projectId: String(data.projectId || projectId),
        ownerId: String(data.ownerId || ''),
        actorUid: String(data.actorUid || ''),
        actorName: String(data.actorName || 'User'),
        action: String(data.action || ''),
        details: String(data.details || ''),
        module: (data.module || 'analyzer') as ActivityHistoryRecord['module'],
        createdAt: toMs(data.createdAt),
      };
    });
  } catch {
    return [];
  }
}

// ─── Scope Comparisons & Atomic Project Version History ──────────────────────

export async function fetchScopeComparisons(projectId: string): Promise<ScopeComparisonRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'projects', projectId, 'scope_comparisons'), orderBy('updatedAt', 'desc'), limit(30))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        projectId: String(data.projectId || projectId),
        ownerId: String(data.ownerId || ''),
        baseVersion: Number(data.baseVersion || 1),
        mode: (data.mode === 'replacement' ? 'replacement' : 'additional') as ScopeComparisonMode,
        newRequestText: String(data.newRequestText || ''),
        summary: String(data.summary || ''),
        changes: Array.isArray(data.changes) ? (data.changes as ScopeChangeItem[]) : [],
        status: data.status === 'approved' ? 'approved' : 'draft',
        createdAt: toMs(data.createdAt),
        updatedAt: toMs(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `projects/${projectId}/scope_comparisons`);
  }
}

export async function saveScopeComparisonDraft(params: {
  id?: string;
  projectId: string;
  ownerId: string;
  baseVersion: number;
  mode: ScopeComparisonMode;
  newRequestText: string;
  summary: string;
  changes: ScopeChangeItem[];
  status?: 'draft' | 'approved';
}): Promise<string> {
  const id = params.id || generateSafeId('scmp');
  const ref = doc(db, 'projects', params.projectId, 'scope_comparisons', id);
  try {
    const sanitizedChanges = params.changes.slice(0, 60).map((c) => stripUndefined({ ...c }));
    if (params.id) {
      await updateDoc(ref, {
        mode: params.mode,
        newRequestText: params.newRequestText.slice(0, 10000),
        summary: params.summary.slice(0, 1200),
        changes: sanitizedChanges,
        status: params.status || 'draft',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id,
        projectId: params.projectId,
        ownerId: params.ownerId,
        baseVersion: params.baseVersion,
        mode: params.mode,
        newRequestText: params.newRequestText.slice(0, 10000),
        summary: params.summary.slice(0, 1200),
        changes: sanitizedChanges,
        status: params.status || 'draft',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${params.projectId}/scope_comparisons/${id}`);
  }
}

export async function fetchProjectVersions(projectId: string): Promise<ProjectVersionRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'projects', projectId, 'project_versions'), orderBy('version', 'desc'), limit(50))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        projectId: String(data.projectId || projectId),
        ownerId: String(data.ownerId || ''),
        version: Number(data.version || 1),
        previousVersionId: String(data.previousVersionId || ''),
        label: String(data.label || `Version ${data.version || 1}`),
        changeSummary: String(data.changeSummary || ''),
        authorUid: String(data.authorUid || ''),
        authorName: String(data.authorName || 'Owner'),
        approvedRequirements: Array.isArray(data.approvedRequirements)
          ? (data.approvedRequirements as RequirementItem[])
          : [],
        unresolvedDecisions: Array.isArray(data.unresolvedDecisions)
          ? (data.unresolvedDecisions as ClarificationQuestion[])
          : [],
        acceptedChanges: Array.isArray(data.acceptedChanges) ? (data.acceptedChanges as ScopeChangeItem[]) : [],
        rejectedChanges: Array.isArray(data.rejectedChanges) ? (data.rejectedChanges as ScopeChangeItem[]) : [],
        comparisonMode: data.comparisonMode === 'replacement' ? 'replacement' : data.comparisonMode === 'additional' ? 'additional' : undefined,
        restoredFromVersion: typeof data.restoredFromVersion === 'number' ? data.restoredFromVersion : undefined,
        createdAt: toMs(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `projects/${projectId}/project_versions`);
  }
}

/**
 * Atomically approves a new project version inside a Firestore transaction to
 * protect against double-clicks and concurrent conflicting updates.
 * Also syncs approved requirements and flags impacted acceptance criteria & test cases.
 */
export async function commitApprovedProjectVersion(params: {
  projectId: string;
  ownerId: string;
  expectedBaseVersion: number;
  authorUid: string;
  authorName: string;
  label: string;
  changeSummary: string;
  approvedRequirements: RequirementItem[];
  unresolvedDecisions: ClarificationQuestion[];
  acceptedChanges: ScopeChangeItem[];
  rejectedChanges: ScopeChangeItem[];
  comparisonMode?: ScopeComparisonMode;
  restoredFromVersion?: number;
  impactedReqIds: string[];
}): Promise<{ versionId: string; versionNumber: number }> {
  const projectRef = doc(db, 'projects', params.projectId);
  const versionId = generateSafeId('ver');

  try {
    const versionNumber = await runTransaction(db, async (tx) => {
      const projSnap = await tx.get(projectRef);
      if (!projSnap.exists()) throw new Error('Project not found.');
      const currentVersion = Number(projSnap.data().currentVersion || 1);
      if (currentVersion !== params.expectedBaseVersion) {
        throw new Error(
          `Version conflict detected: project is already at v${currentVersion}. Reload Scope Intelligence before approving.`
        );
      }
      const nextVersion = currentVersion + 1;
      const verRef = doc(db, 'projects', params.projectId, 'project_versions', versionId);

      const cleanReqs = params.approvedRequirements.map((r) => stripUndefined({ ...r }));
      const cleanClar = params.unresolvedDecisions.map((q) => stripUndefined({ ...q }));
      const cleanAccepted = params.acceptedChanges.map((c) => stripUndefined({ ...c }));
      const cleanRejected = params.rejectedChanges.map((c) => stripUndefined({ ...c }));

      tx.set(
        verRef,
        stripUndefined({
          id: versionId,
          projectId: params.projectId,
          ownerId: params.ownerId,
          version: nextVersion,
          previousVersionId: `v${currentVersion}`,
          label: params.label.slice(0, 140),
          changeSummary: params.changeSummary.slice(0, 1200),
          authorUid: params.authorUid,
          authorName: params.authorName.slice(0, 120),
          approvedRequirements: cleanReqs,
          unresolvedDecisions: cleanClar,
          acceptedChanges: cleanAccepted,
          rejectedChanges: cleanRejected,
          comparisonMode: params.comparisonMode,
          restoredFromVersion: params.restoredFromVersion,
          createdAt: serverTimestamp(),
        })
      );

      tx.update(projectRef, {
        currentVersion: nextVersion,
        updatedAt: serverTimestamp(),
      });

      return nextVersion;
    });

    // Replace/sync requirements subcollection cleanly so the entire app reflects the approved version
    try {
      const reqsSnap = await getDocs(
        query(collection(db, 'projects', params.projectId, 'requirements'), limit(120))
      );
      const existingIds = new Set(reqsSnap.docs.map((d) => d.id));
      const keepIds = new Set(params.approvedRequirements.map((r) => r.id));
      const batch = writeBatch(db);

      for (const d of reqsSnap.docs) {
        if (!keepIds.has(d.id)) batch.delete(d.ref);
      }

      params.approvedRequirements.slice(0, 100).forEach((r, idx) => {
        const ref = doc(db, 'projects', params.projectId, 'requirements', r.id);
        const mutableFields: Record<string, unknown> = {
          title: r.title.slice(0, 240),
          classification: r.classification,
          category: r.category,
          quote: r.classification === 'missing' ? '' : (r.quote || '').slice(0, 2000),
          evidenceContext: (r.evidenceContext || '').slice(0, 600),
          explanation: (r.explanation || '').slice(0, 1500),
          needsReview: Boolean(r.needsReview),
          sortOrder: idx,
          updatedAt: serverTimestamp(),
        };
        if (r.classification !== 'missing' && typeof r.sourceStart === 'number' && Number.isFinite(r.sourceStart) && r.sourceStart >= 0) {
          mutableFields.sourceStart = Math.round(r.sourceStart);
        }
        if (r.classification !== 'missing' && typeof r.sourceEnd === 'number' && Number.isFinite(r.sourceEnd) && r.sourceEnd >= 0) {
          mutableFields.sourceEnd = Math.round(r.sourceEnd);
        }
        if (r.origin === 'ai' || r.origin === 'user' || r.origin === 'clarification' || r.origin === 'scope-change') {
          mutableFields.origin = r.origin;
        }
        if (typeof r.domainCategory === 'string' && r.domainCategory.trim()) {
          mutableFields.domainCategory = r.domainCategory.slice(0, 80);
        }

        if (existingIds.has(r.id)) {
          batch.update(ref, mutableFields);
        } else {
          batch.set(ref, {
            id: r.id,
            projectId: params.projectId,
            ownerId: params.ownerId,
            ...mutableFields,
            createdAt: serverTimestamp(),
          });
        }
      });

      await batch.commit();
    } catch {
      throw new Error(
        `Version v${versionNumber} snapshot was recorded, but syncing the active requirements failed. Please refresh Scope Intelligence and restore v${versionNumber} if items look outdated.`
      );
    }

    // Cross-module traceability: mark linked acceptance criteria & test cases as Needs Review
    if (params.impactedReqIds.length > 0) {
      const impactedSet = new Set(params.impactedReqIds);
      const [critSnap, testSnap] = await Promise.all([
        getDocs(query(collection(db, 'projects', params.projectId, 'acceptance_criteria'), limit(150))),
        getDocs(query(collection(db, 'projects', params.projectId, 'test_cases'), limit(150))),
      ]);
      const flagBatch = writeBatch(db);
      let flagCount = 0;
      critSnap.docs.forEach((d) => {
        if (impactedSet.has(String(d.data().reqId || ''))) {
          flagBatch.update(d.ref, {
            needsReview: true,
            approvalStatus: d.data().approvalStatus === 'approved' ? 'needs_review' : d.data().approvalStatus,
            updatedAt: serverTimestamp(),
          });
          flagCount += 1;
        }
      });
      testSnap.docs.forEach((d) => {
        if (impactedSet.has(String(d.data().reqId || ''))) {
          flagBatch.update(d.ref, {
            needsReview: true,
            status: d.data().status === 'Passed' ? 'Needs Review' : d.data().status,
            updatedAt: serverTimestamp(),
          });
          flagCount += 1;
        }
      });
      if (flagCount > 0) await flagBatch.commit();
    }

    await logProjectActivity({
      projectId: params.projectId,
      ownerId: params.ownerId,
      actorUid: params.authorUid,
      actorName: params.authorName,
      action: params.restoredFromVersion
        ? `Restored v${params.restoredFromVersion} as v${versionNumber}`
        : `Approved scope version v${versionNumber}`,
      details: params.changeSummary,
      module: 'scope',
    });

    return { versionId, versionNumber };
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Version v')) {
      throw err;
    }
    if (err instanceof Error && err.message.startsWith('Version conflict')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `projects/${params.projectId}/project_versions`);
  }
}

// ─── Acceptance Criteria ─────────────────────────────────────────────────────

export async function fetchAcceptanceCriteria(projectId: string): Promise<AcceptanceCriterionRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'projects', projectId, 'acceptance_criteria'), orderBy('createdAt', 'asc'), limit(120))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        projectId: String(data.projectId || projectId),
        ownerId: String(data.ownerId || ''),
        reqId: String(data.reqId || ''),
        reqTitle: String(data.reqTitle || ''),
        givenText: String(data.givenText || ''),
        whenText: String(data.whenText || ''),
        thenText: String(data.thenText || ''),
        evidenceQuote: String(data.evidenceQuote || ''),
        approvalStatus: (data.approvalStatus || 'proposed') as AcceptanceCriterionRecord['approvalStatus'],
        verificationStatus: (data.verificationStatus || 'unverified') as AcceptanceCriterionRecord['verificationStatus'],
        assumptionsRequiringApproval: String(data.assumptionsRequiringApproval || ''),
        source: data.source === 'user' ? 'user' : 'ai',
        needsReview: Boolean(data.needsReview),
        createdAt: toMs(data.createdAt),
        updatedAt: toMs(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `projects/${projectId}/acceptance_criteria`);
  }
}

export async function saveAcceptanceCriterion(
  item: Omit<AcceptanceCriterionRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<string> {
  const id = item.id || generateSafeId('ac');
  const ref = doc(db, 'projects', item.projectId, 'acceptance_criteria', id);
  try {
    const mutablePayload = {
      reqId: item.reqId,
      reqTitle: item.reqTitle.slice(0, 240),
      givenText: item.givenText.slice(0, 800),
      whenText: item.whenText.slice(0, 800),
      thenText: item.thenText.slice(0, 800),
      evidenceQuote: item.evidenceQuote.slice(0, 1000),
      approvalStatus: item.approvalStatus,
      verificationStatus: item.verificationStatus,
      assumptionsRequiringApproval: item.assumptionsRequiringApproval.slice(0, 600),
      source: item.source,
      needsReview: Boolean(item.needsReview),
      updatedAt: serverTimestamp(),
    };
    if (item.id) {
      await updateDoc(ref, mutablePayload);
    } else {
      await setDoc(ref, {
        id,
        projectId: item.projectId,
        ownerId: item.ownerId,
        ...mutablePayload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${item.projectId}/acceptance_criteria/${id}`);
  }
}

export async function deleteAcceptanceCriterion(projectId: string, id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'projects', projectId, 'acceptance_criteria', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}/acceptance_criteria/${id}`);
  }
}

// ─── Test Cases ──────────────────────────────────────────────────────────────

export async function fetchTestCases(projectId: string): Promise<TestCaseRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'projects', projectId, 'test_cases'), orderBy('createdAt', 'asc'), limit(150))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        projectId: String(data.projectId || projectId),
        ownerId: String(data.ownerId || ''),
        reqId: String(data.reqId || ''),
        reqTitle: String(data.reqTitle || ''),
        criterionId: String(data.criterionId || ''),
        title: String(data.title || ''),
        preconditions: String(data.preconditions || ''),
        steps: Array.isArray(data.steps) ? data.steps.map(String) : [],
        expectedResult: String(data.expectedResult || ''),
        actualResult: String(data.actualResult || ''),
        priority: (data.priority === 'high' || data.priority === 'low' ? data.priority : 'medium') as TestCaseRecord['priority'],
        testType: (data.testType || 'functional') as TestCaseRecord['testType'],
        status: (data.status || 'Not Run') as TestExecutionStatus,
        testerNotes: String(data.testerNotes || ''),
        needsReview: Boolean(data.needsReview),
        source: data.source === 'user' ? 'user' : 'ai',
        createdAt: toMs(data.createdAt),
        updatedAt: toMs(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `projects/${projectId}/test_cases`);
  }
}

export async function saveTestCase(
  item: Omit<TestCaseRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<string> {
  const id = item.id || generateSafeId('tc');
  const ref = doc(db, 'projects', item.projectId, 'test_cases', id);
  try {
    const mutablePayload = {
      reqId: item.reqId,
      reqTitle: item.reqTitle.slice(0, 240),
      criterionId: item.criterionId,
      title: item.title.slice(0, 240),
      preconditions: item.preconditions.slice(0, 600),
      steps: item.steps.slice(0, 10),
      expectedResult: item.expectedResult.slice(0, 800),
      actualResult: item.actualResult.slice(0, 800),
      priority: item.priority,
      testType: item.testType,
      status: item.status,
      testerNotes: item.testerNotes.slice(0, 1000),
      needsReview: Boolean(item.needsReview),
      source: item.source,
      updatedAt: serverTimestamp(),
    };
    if (item.id) {
      await updateDoc(ref, mutablePayload);
    } else {
      await setDoc(ref, {
        id,
        projectId: item.projectId,
        ownerId: item.ownerId,
        ...mutablePayload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${item.projectId}/test_cases/${id}`);
  }
}

export async function deleteTestCase(projectId: string, id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'projects', projectId, 'test_cases', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}/test_cases/${id}`);
  }
}

// ─── Dependency Map Nodes & Edges ────────────────────────────────────────────

export async function fetchDependencyGraph(projectId: string): Promise<{
  nodes: DependencyNodeRecord[];
  edges: DependencyEdgeRecord[];
}> {
  try {
    const [nodeSnap, edgeSnap] = await Promise.all([
      getDocs(query(collection(db, 'projects', projectId, 'dependency_nodes'), limit(150))),
      getDocs(query(collection(db, 'projects', projectId, 'dependency_edges'), limit(250))),
    ]);
    const nodes: DependencyNodeRecord[] = nodeSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        projectId: String(data.projectId || projectId),
        ownerId: String(data.ownerId || ''),
        refId: String(data.refId || ''),
        label: String(data.label || ''),
        description: String(data.description || ''),
        nodeType: (data.nodeType || 'requirement') as DependencyNodeRecord['nodeType'],
        status: (data.status || 'unclear') as DependencyNodeRecord['status'],
        quote: String(data.quote || ''),
        clarificationQuestion: String(data.clarificationQuestion || ''),
        x: Number(data.x || 0),
        y: Number(data.y || 0),
        source: (data.source || 'project') as DependencyNodeRecord['source'],
        updatedAt: toMs(data.updatedAt),
      };
    });
    const edges: DependencyEdgeRecord[] = edgeSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        projectId: String(data.projectId || projectId),
        ownerId: String(data.ownerId || ''),
        sourceId: String(data.sourceId || ''),
        targetId: String(data.targetId || ''),
        edgeType: (data.edgeType || 'depends_on') as DependencyEdgeRecord['edgeType'],
        label: String(data.label || ''),
        origin: (data.origin || 'deterministic') as DependencyEdgeRecord['origin'],
        confirmed: Boolean(data.confirmed),
        updatedAt: toMs(data.updatedAt),
      };
    });
    return { nodes, edges };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `projects/${projectId}/dependency_nodes`);
  }
}

export async function saveDependencyGraph(
  projectId: string,
  ownerId: string,
  nodes: DependencyNodeRecord[],
  edges: DependencyEdgeRecord[]
): Promise<void> {
  try {
    const [existingNodes, existingEdges] = await Promise.all([
      getDocs(query(collection(db, 'projects', projectId, 'dependency_nodes'), limit(150))),
      getDocs(query(collection(db, 'projects', projectId, 'dependency_edges'), limit(250))),
    ]);

    const keepNodeIds = new Set(nodes.slice(0, 120).map((n) => n.id));
    const keepEdgeIds = new Set(edges.slice(0, 200).map((e) => e.id));
    const batch = writeBatch(db);
    let opCount = 0;

    for (const d of existingNodes.docs) {
      if (!keepNodeIds.has(d.id)) {
        batch.delete(d.ref);
        opCount += 1;
      }
    }
    for (const d of existingEdges.docs) {
      if (!keepEdgeIds.has(d.id)) {
        batch.delete(d.ref);
        opCount += 1;
      }
    }
    if (opCount > 450) {
      throw new Error('Dependency graph exceeds single-batch safety limit. Remove unused nodes before saving.');
    }

    for (const n of nodes.slice(0, 120)) {
      batch.set(doc(db, 'projects', projectId, 'dependency_nodes', n.id), {
        id: n.id,
        projectId,
        ownerId,
        refId: n.refId,
        label: n.label.slice(0, 140),
        description: n.description.slice(0, 800),
        nodeType: n.nodeType,
        status: n.status,
        quote: n.quote.slice(0, 1200),
        clarificationQuestion: n.clarificationQuestion.slice(0, 600),
        x: Math.round(n.x),
        y: Math.round(n.y),
        source: n.source,
        updatedAt: serverTimestamp(),
      });
    }

    for (const e of edges.slice(0, 200)) {
      batch.set(doc(db, 'projects', projectId, 'dependency_edges', e.id), {
        id: e.id,
        projectId,
        ownerId,
        sourceId: e.sourceId,
        targetId: e.targetId,
        edgeType: e.edgeType,
        label: e.label.slice(0, 80),
        origin: e.origin,
        confirmed: Boolean(e.confirmed),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${projectId}/dependency_nodes`);
  }
}
