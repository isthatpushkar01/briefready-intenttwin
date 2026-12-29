import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertGraph,
  checkVersion,
  demoMessage,
  editedCriterion,
  proposal,
} from '../src/lib/releaseChecks.ts';
import { analyzeDependencyGraph, buildDeterministicDependencyGraph } from '../src/lib/dependencyGraph.ts';
import type { AcceptanceCriterionRecord, RequirementItem } from '../src/types.ts';

test('demo distinguishes provider, connectivity and authorization failures', () => {
  for (const code of ['auth/admin-restricted-operation', 'auth/operation-not-allowed'])
    assert.match(demoMessage({ code }), /Anonymous/);
  assert.match(demoMessage({ code: 'auth/network-request-failed' }), /network/);
  assert.match(demoMessage({ code: 'permission-denied' }), /Firestore/);
});
test('empty or deferred answers cannot confirm', () => {
  for (const v of ['', '  ', '???', 'tbd', 'not sure']) assert.throws(() => proposal('Payment', v));
});
test('proposal retains the supplied clarification', () => {
  assert.deepEqual(proposal('Gateway', ' Razorpay '), { answer: 'Razorpay', text: 'Gateway — Razorpay' });
});
const criterion = {
  title: 'Booking',
  reqId: 'r',
  givenText: 'Available',
  whenText: 'Book',
  thenText: 'Reserved',
  approvalStatus: 'approved',
} as AcceptanceCriterionRecord;
test('criterion rejects incomplete edits', () =>
  assert.throws(() => editedCriterion({ ...criterion, thenText: ' ' })));
test('editing an approved criterion resets approval and verification', () => {
  const next = editedCriterion({ ...criterion, title: 'Updated' });
  assert.equal(next.approvalStatus, 'proposed');
  assert.equal(next.verificationStatus, 'unverified');
  assert.ok(next.needsReview);
  assert.equal(criterion.approvalStatus, 'approved');
});
const base = [
  { id: 'a', title: 'Appointment booking', classification: 'confirmed' },
  { id: 'b', title: 'Booking confirmation approval rule', classification: 'missing' },
] as RequirementItem[];
test('repeated approval against an old base cannot add a version', () =>
  assert.throws(() => checkVersion(2, 1, base, base)));
test('approval cannot drop unrelated requirements or accept duplicates', () => {
  assert.throws(() => checkVersion(1, 1, base, [base[0]]));
  assert.throws(() => checkVersion(1, 1, base, [...base, base[0]]));
  checkVersion(2, 2, base, [base[0]], true);
});
test('resolving a prerequisite clears its blocker', () => {
  const { nodes, edges } = buildDeterministicDependencyGraph({
    projectId: 'p',
    projectName: 'Salon',
    ownerId: 'u',
    requirements: base,
  });
  assert.ok(analyzeDependencyGraph(nodes, edges).blockedNodeIds.length);
  assert.equal(
    analyzeDependencyGraph(
      nodes.map((n) => ({ ...n, status: 'confirmed' })),
      edges,
    ).blockedNodeIds.length,
    0,
  );
});
test('graph save preserves 121 nodes, rejects dangling edges and excessive writes', () => {
  const nodes = Array.from({ length: 121 }, (_, i) => ({ id: String(i) }));
  assertGraph(nodes, []);
  assert.equal(nodes.length, 121);
  assert.throws(() => assertGraph(nodes, [], 330));
  assert.throws(() => assertGraph(nodes, [{ id: 'x', sourceId: '0', targetId: 'missing' }]));
});
test('empty project has no blockers and cannot be approved', () => {
  assert.deepEqual(analyzeDependencyGraph([], []).blockedNodeIds, []);
  assert.throws(() => checkVersion(1, 1, [], []));
});
