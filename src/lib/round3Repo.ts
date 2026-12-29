import { newProposals, rowKey, type GeneratedRow } from './generatedRows';
import { assertGraph, checkVersion, proposal } from './releaseChecks';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  getDocsFromServer,
  where,
  deleteField,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  type Transaction,
  type DocumentSnapshot,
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
      query(
        collection(db, 'projects', projectId, 'activity_history'),
        orderBy('createdAt', 'desc'),
        limit(50),
      ),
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
      query(
        collection(db, 'projects', projectId, 'scope_comparisons'),
        orderBy('updatedAt', 'desc'),
        limit(30),
      ),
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
    if (params.changes.length > 60) throw Error('Review at most 60 changes at once.');
    const sanitizedChanges = params.changes.map((c) => stripUndefined({ ...c }));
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
      query(collection(db, 'projects', projectId, 'project_versions'), orderBy('version', 'desc'), limit(50)),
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
        acceptedChanges: Array.isArray(data.acceptedChanges)
          ? (data.acceptedChanges as ScopeChangeItem[])
          : [],
        rejectedChanges: Array.isArray(data.rejectedChanges)
          ? (data.rejectedChanges as ScopeChangeItem[])
          : [],
        comparisonMode:
          data.comparisonMode === 'replacement'
            ? 'replacement'
            : data.comparisonMode === 'additional'
              ? 'additional'
              : undefined,
        restoredFromVersion:
          typeof data.restoredFromVersion === 'number' ? data.restoredFromVersion : undefined,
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
  base: RequirementItem[];
  draft?: {
    id: string;
    changes: ScopeChangeItem[];
    summary: string;
    newRequestText: string;
    mode: ScopeComparisonMode;
  };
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
  const versionId = 'v' + (params.expectedBaseVersion + 1);
  const list = (name: string) => getDocsFromServer(collection(projectRef, name));
  const [rows, criteria, tests] = await Promise.all([
    list('requirements'),
    list('acceptance_criteria'),
    list('test_cases'),
  ]);
  const impacted = new Set(params.impactedReqIds);
  const restoring = params.restoredFromVersion !== undefined;
  const linked = [...criteria.docs, ...tests.docs].filter((d) => restoring || impacted.has(d.data().reqId));
  const docs = new Map(rows.docs.map((d) => [d.id, d]));
  const next = params.approvedRequirements.map((item, i) => {
    // Preserve evidence and metadata for untouched rows, even if the API normalizes them.
    const original = params.base.find((r) => r.id === item.id);
    const r = !restoring && original && !impacted.has(item.id) ? original : item;
    return stripUndefined({
      ...r,
      projectId: params.projectId,
      ownerId: params.ownerId,
      sortOrder: i,
      needsReview: !!r.needsReview,
      quote: r.classification === 'missing' ? '' : r.quote,
    });
  });
  if (linked.filter((d) => d.ref.parent.id === 'test_cases' && d.data().status !== 'Not Run').length > 15)
    throw Error('Review affects too many previous executions for one secure transaction. No changes saved.');
  const ids = new Set(params.approvedRequirements.map((r) => r.id));
  const omitted = rows.docs.filter((d) => !ids.has(d.id));
  if (next.length + omitted.length + linked.length * 2 + 4 > 450)
    throw Error('Too many linked records for one approval. Nothing saved.');
  const draft = params.draft;
  const versionNumber = await runTransaction(db, async (tx) => {
    const project = await tx.get(projectRef);
    if (!project.exists() || project.data().ownerId !== params.ownerId) throw Error('Project unavailable.');
    const current = Number(project.data().currentVersion || 1);
    checkVersion(current, params.expectedBaseVersion, params.base, params.approvedRequirements, restoring);
    const archive = doc(projectRef, 'project_versions', versionId);
    const first = doc(projectRef, 'project_versions', 'v1');
    const draftRef = draft && doc(projectRef, 'scope_comparisons', draft.id);
    if ((await tx.get(archive)).exists()) throw Error('Version conflict. Reload.');
    const baseline = current === 1 && !(await tx.get(first)).exists();
    if (draftRef) {
      const record = (await tx.get(draftRef)).data();
      if (record?.status !== 'draft' || record.baseVersion !== current)
        throw Error('Stale comparison. Compare again.');
    }
    const live = await Promise.all(rows.docs.map((d) => tx.get(d.ref)));
    const review = await Promise.all(linked.map((d) => tx.get(d.ref)));
    const additions = await Promise.all(
      [...ids].filter((id) => !docs.has(id)).map((id) => tx.get(doc(projectRef, 'requirements', id))),
    );
    if (review.some((d, i) => !d.exists() || d.data().reqId !== linked[i].data().reqId))
      throw Error('Version conflict. A linked test or criterion changed. Reload.');
    if (
      additions.some((d) => d.exists()) ||
      live.length !== params.base.length ||
      live.some((d) => {
        const r = params.base.find((x) => x.id === d.id);
        const data = d.data();
        return !data || !r || Object.entries(r).some(([k, v]) => v !== undefined && data[k] !== v);
      })
    )
      throw Error('Version conflict. Requirements changed. Reload before approving.');
    const common = {
      projectId: params.projectId,
      ownerId: params.ownerId,
      authorUid: params.authorUid,
      authorName: params.authorName.slice(0, 120),
      createdAt: serverTimestamp(),
    };
    if (baseline)
      tx.set(first, {
        ...common,
        id: 'v1',
        version: 1,
        previousVersionId: '',
        label: 'Original scope',
        changeSummary: 'Before first approval',
        approvedRequirements: params.base.map((r) => stripUndefined({ ...r })),
        unresolvedDecisions: params.unresolvedDecisions.map((q) => stripUndefined({ ...q })),
        acceptedChanges: [],
        rejectedChanges: [],
      });
    tx.set(
      archive,
      stripUndefined({
        ...common,
        id: versionId,
        version: current + 1,
        previousVersionId: 'v' + current,
        label: params.label,
        changeSummary: params.changeSummary,
        approvedRequirements: next,
        // Keep manual edits since the last approval recoverable even on a restore.
        beforeRestore: restoring ? params.base.map(r=>stripUndefined({...r})) : undefined,
        unresolvedDecisions: params.unresolvedDecisions.map((q) => stripUndefined({ ...q })),
        acceptedChanges: params.acceptedChanges.map((c) => stripUndefined({ ...c })),
        rejectedChanges: params.rejectedChanges.map((c) => stripUndefined({ ...c })),
        comparisonMode: params.comparisonMode,
        restoredFromVersion: params.restoredFromVersion,
      }),
    );
    if (draft && draftRef)
      tx.update(draftRef, {
        mode: draft.mode,
        newRequestText: draft.newRequestText,
        changes: draft.changes.map((c) => stripUndefined({ ...c })),
        summary: draft.summary,
        status: 'approved',
        updatedAt: serverTimestamp(),
      });
    // Only an explicit restore can remove rows from the active view. Prior snapshots stay immutable.
    if (restoring) omitted.forEach((d) => tx.delete(d.ref));
    next.forEach((r, i) => {
      const id = params.approvedRequirements[i].id;
      const old = docs.get(id);
      tx.set(doc(projectRef, 'requirements', id), {
        ...r,
        createdAt: old?.data().createdAt ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    for (const d of review) {
      if (!d.exists()) throw Error('Linked record changed. Reload.');
      if (d.ref.parent.id === 'test_cases') {
        if (d.data().status !== 'Not Run') archiveTest(tx, d);
        tx.update(d.ref, {
          needsReview: true,
          status: d.data().status === 'Not Run' ? 'Not Run' : 'Needs Review',
          updatedAt: serverTimestamp(),
        });
      } else
        tx.update(d.ref, {
          needsReview: true,
          approvalStatus: 'needs_review',
          verificationStatus: 'unverified',
          updatedAt: serverTimestamp(),
        });
    }
    tx.update(projectRef, { currentVersion: current + 1, updatedAt: serverTimestamp() });
    return current + 1;
  });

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
}

function archiveTest(tx: Transaction, d: DocumentSnapshot) {
  tx.set(doc(collection(d.ref, 'history')), { ...d.data(), archivedAt: serverTimestamp() });
}

export async function fetchAcceptanceCriteria(projectId: string): Promise<AcceptanceCriterionRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'projects', projectId, 'acceptance_criteria'), orderBy('createdAt', 'asc')),
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        projectId: String(data.projectId || projectId),
        ownerId: String(data.ownerId || ''),
        reqId: String(data.reqId || ''),
        reqTitle: String(data.reqTitle || ''),
        title: String(data.title || data.reqTitle || ''),
        givenText: String(data.givenText || ''),
        whenText: String(data.whenText || ''),
        thenText: String(data.thenText || ''),
        evidenceQuote: String(data.evidenceQuote || ''),
        approvalStatus: (data.approvalStatus || 'proposed') as AcceptanceCriterionRecord['approvalStatus'],
        verificationStatus: (data.verificationStatus ||
          'unverified') as AcceptanceCriterionRecord['verificationStatus'],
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

// One version-checked commit for the entire response. Stable document IDs let
// concurrent requests retry without replacing reviewed or executed records.
export async function saveProposals<T extends GeneratedRow>(
  existing: T[], proposed: T[], version: number,
): Promise<number> {
  if (!proposed.length) throw Error('No usable suggestions returned. Review confirmed requirements and retry.');
  const { projectId, ownerId } = proposed[0];
  const isCriterion = 'thenText' in proposed[0];
  if (proposed.length > (isCriterion ? 40 : 30)) throw Error('Too many suggestions. Nothing saved.');
  const rows = newProposals(existing, proposed);
  if (!rows.length) return 0;
  const parent = doc(db, 'projects', projectId);
  const entries = await Promise.all(rows.map(async row => {
    if (row.projectId !== projectId || row.ownerId !== ownerId || row.source !== 'ai' ||
        isCriterion !== ('thenText' in row)) throw Error('Unexpected proposal. Nothing saved.');
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(rowKey(row)));
    const id = 'gen-' + Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
    const ref = doc(parent, isCriterion ? 'acceptance_criteria' : 'test_cases', id);
    const reqTitle = row.reqTitle.slice(0, 240);
    const payload = 'thenText' in row
      ? { ...row, title: reqTitle, evidenceQuote: row.evidenceQuote.slice(0, 1000),
          approvalStatus: 'proposed', verificationStatus: 'unverified' }
      : { ...row, status: 'Not Run', actualResult: '', testerNotes: '' };
    return { ref, data: { ...payload, id, reqTitle, createdAt: serverTimestamp(), updatedAt: serverTimestamp() } };
  }));
  return runTransaction(db, async tx => {
    const [project, ...prior] = await Promise.all([tx.get(parent), ...entries.map(e => tx.get(e.ref))]);
    if (!project.exists() || (project.data().currentVersion || 1) !== version)
      throw Error('Scope changed during generation. Refresh and try again.');
    let added = 0;
    entries.forEach(({ ref, data }, i) => {
      if (!prior[i].exists()) {
        tx.set(ref, data);
        added++;
      }
    });
    return added;
  });
}

export async function saveAcceptanceCriterion(
  item: Omit<AcceptanceCriterionRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
): Promise<string> {
  const id = item.id || generateSafeId('ac');
  const ref = doc(db, 'projects', item.projectId, 'acceptance_criteria', id);
  try {
    const mutablePayload = {
      reqId: item.reqId,
      reqTitle: item.reqTitle.slice(0, 240),
      title: item.title || item.reqTitle,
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
      const linked = await getDocsFromServer(
        query(collection(db, 'projects', item.projectId, 'test_cases'), where('criterionId', '==', id)),
      );
      if (linked.size > 220 || linked.docs.filter((d) => d.data().status !== 'Not Run').length > 15)
        throw Error('Too many linked tests for a secure atomic edit. Nothing saved.');
      await runTransaction(db, async (tx) => {
        const before = (await tx.get(ref)).data();
        if (!before || ('updatedAt' in item && toMs(before.updatedAt) !== item.updatedAt))
          throw Error('Criterion changed. Reload.');
        const changed = [
          'title',
          'reqId',
          'givenText',
          'whenText',
          'thenText',
          'assumptionsRequiringApproval',
        ].some(
          (k) =>
            (k === 'title' ? before.title || before.reqTitle : before[k]) !==
            mutablePayload[k as keyof typeof mutablePayload],
        );
        if (changed) {
          Object.assign(mutablePayload, {
            approvalStatus: 'proposed',
            verificationStatus: 'unverified',
            needsReview: true,
          });
          const tests = await Promise.all(linked.docs.map((d) => tx.get(d.ref)));
          for (const d of tests) {
            if (!d.exists() || d.data().criterionId !== id) throw Error('Test changed. Reload.');
            const ran = d.data().status !== 'Not Run';
            if (ran) archiveTest(tx, d);
            tx.update(d.ref, {
              reqId: item.reqId,
              reqTitle: item.reqTitle,
              needsReview: true,
              status: ran ? 'Needs Review' : 'Not Run',
              updatedAt: serverTimestamp(),
            });
          }
        }
        tx.update(ref, mutablePayload);
      });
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
      query(collection(db, 'projects', projectId, 'test_cases'), orderBy('createdAt', 'asc')),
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
        priority: (data.priority === 'high' || data.priority === 'low'
          ? data.priority
          : 'medium') as TestCaseRecord['priority'],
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
  item: Omit<TestCaseRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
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
      steps: item.steps,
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
      await runTransaction(db, async (tx) => {
        const old = await tx.get(ref);
        if (!old.exists() || ('updatedAt' in item && toMs(old.data().updatedAt) !== item.updatedAt))
          throw Error('Test changed. Reload.');
        if (old.data().status !== 'Not Run') archiveTest(tx, old);
        tx.update(ref, mutablePayload);
      });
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
      getDocs(query(collection(db, 'projects', projectId, 'dependency_nodes'))),
      getDocs(query(collection(db, 'projects', projectId, 'dependency_edges'))),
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
  edges: DependencyEdgeRecord[],
  decision?: { req: RequirementItem; answer: string; question: string; qid?: string; confirmed: true },
): Promise<void> {
  try {
    const [existingNodes, existingEdges] = await Promise.all([
      getDocs(query(collection(db, 'projects', projectId, 'dependency_nodes'))),
      getDocs(query(collection(db, 'projects', projectId, 'dependency_edges'))),
    ]);

    const keepNodeIds = new Set(nodes.map((n) => n.id));
    const keepEdgeIds = new Set(edges.map((e) => e.id));
    await runTransaction(db, async (batch) => {
      const project = doc(db, 'projects', projectId);
      if (decision) {
        const { req, question, qid } = decision;
        if (!decision.confirmed || !nodes.some((n) => n.refId === req.id && n.status === 'confirmed'))
          throw Error('Confirm the proposed decision first.');
        const { answer, text } = proposal(req.title, decision.answer);
        const ref = doc(project, 'requirements', req.id);
        const brief = doc(project, 'briefs', 'current');
        const q = doc(project, 'clarifications', qid || generateSafeId('clar'));
        const [before, b, prior] = await Promise.all([batch.get(ref), batch.get(brief), batch.get(q)]);
        const old = before.data();
        if (
          !old ||
          old.title !== req.title ||
          old.classification !== req.classification ||
          !['missing', 'unclear'].includes(old.classification) ||
          prior.data()?.answered
        )
          throw Error('Decision changed. Reload before resolving.');
        if (prior.exists() && prior.data().relatedReqId !== req.id) throw Error('Question changed. Reload.');
        if (!question.trim() || question.length > 1200) throw Error('Invalid clarification question.');
        const stamp = serverTimestamp();
        const response = { answered: true, answer, answeredByUid: ownerId, updatedAt: stamp };
        if (prior.exists()) batch.update(q, response);
        else
          batch.set(q, {
            ...response,
            id: q.id,
            projectId,
            ownerId,
            relatedReqId: req.id,
            relatedReq: req.title,
            priority: 'high',
            question,
            reason: 'Dependency clarification',
            selected: true,
            sortOrder: old.sortOrder,
            createdAt: stamp,
          });
        batch.update(ref, {
          title: text,
          classification: 'confirmed',
          origin: 'clarification',
          quote: answer,
          evidenceContext: 'User clarification: ' + q.id,
          explanation: question,
          needsReview: false,
          sourceStart: deleteField(),
          sourceEnd: deleteField(),
          updatedAt: stamp,
        });
        const sections = [...(b.data()?.sections || [])];
        const entry = {
          id: 'decision-' + q.id,
          title: 'Confirmed decision',
          body: text,
          provenance: 'user',
          evidence: answer,
          isChecklist: false,
        };
        if (sections.length >= 30) throw Error('Brief has 30 sections. Combine sections before resolving.');
        sections.push(entry);
        const update = {
          sections,
          updatedByUid: ownerId,
          updatedAt: stamp,
          version: Number(b.data()?.version || 0) + 1,
        };
        if (b.exists()) batch.update(brief, update);
        else
          batch.set(brief, {
            ...update,
            id: 'current',
            projectId,
            ownerId,
            createdAt: stamp,
            title: 'Project brief',
          });
        batch.update(project, { updatedAt: stamp });
      }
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
      assertGraph(nodes, edges, opCount + (decision ? 4 : 0));

      for (const n of nodes) {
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

      for (const e of edges) {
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
    });
  } catch (err) {
    if (err instanceof Error && !('code' in err)) throw err;
    handleFirestoreError(err, OperationType.WRITE, `projects/${projectId}/dependency_nodes`);
  }
}
