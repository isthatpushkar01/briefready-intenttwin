import test from 'node:test';
import assert from 'node:assert/strict';
import { validateExtractedRequirements } from '../server/evidenceValidator.ts';
import { buildDeterministicScopeDiff, computeTestingProgress } from '../src/lib/scopeEngine.ts';
import { analyzeDependencyGraph, buildDeterministicDependencyGraph } from '../src/lib/dependencyGraph.ts';
import type { RequirementItem, DependencyNodeRecord, DependencyEdgeRecord } from '../src/types.ts';

function makeReq(
  overrides: Partial<RequirementItem> & Pick<RequirementItem, 'id' | 'title' | 'classification'>
): RequirementItem {
  return {
    category: 'Features',
    quote: '',
    evidenceContext: '',
    explanation: '',
    needsReview: false,
    ...overrides,
  };
}

test('buildDeterministicDependencyGraph links Glow Salon blockers and skips excluded payment items', () => {
  const reqs: RequirementItem[] = [
    makeReq({ id: 'r-book', title: 'Appointment booking', classification: 'confirmed' }),
    makeReq({ id: 'r-confirm', title: 'Booking confirmation approval rule', classification: 'missing' }),
    makeReq({ id: 'r-gallery', title: 'Photo gallery page', classification: 'confirmed' }),
    makeReq({ id: 'r-pay-ex', title: 'Online payments deposit excluded', classification: 'excluded', category: 'Constraints' }),
    makeReq({ id: 'r-launch', title: 'Launch timeline', classification: 'unclear', category: 'Deadline' }),
  ];

  const graph = buildDeterministicDependencyGraph({
    projectId: 'glow-salon',
    ownerId: 'u-judge',
    projectName: 'Glow Salon Website',
    requirements: reqs,
  });

  // Root node + 5 requirement nodes
  assert.equal(graph.nodes.length, 6);

  // Excluded payment item must NOT become a blocking dependency of booking
  const paymentEdge = graph.edges.find(
    (e) => e.sourceId === 'node-req-r-book' && e.targetId === 'node-req-r-pay-ex'
  );
  assert.equal(paymentEdge, undefined);

  // Missing confirmation rule must deterministically block booking
  const confirmEdge = graph.edges.find(
    (e) => e.sourceId === 'node-req-r-book' && e.targetId === 'node-req-r-confirm'
  );
  assert.ok(confirmEdge);
  assert.equal(confirmEdge.origin, 'deterministic');
  assert.equal(confirmEdge.confirmed, true);

  const analysis = analyzeDependencyGraph(graph.nodes, graph.edges);
  assert.deepEqual(analysis.directBlockers['node-req-r-book'], ['node-req-r-confirm']);
  assert.equal(analysis.cycles.length, 0);
});

test('analyzeDependencyGraph handles self-loop edges cleanly without infinite loops', () => {
  const node: DependencyNodeRecord = {
    id: 'n1',
    projectId: 'p1',
    ownerId: 'u1',
    refId: 'n1',
    label: 'Self',
    description: '',
    nodeType: 'requirement',
    status: 'confirmed',
    quote: '',
    clarificationQuestion: '',
    x: 0,
    y: 0,
    source: 'project',
    updatedAt: 1,
  };
  const selfEdge: DependencyEdgeRecord = {
    id: 'e-self',
    projectId: 'p1',
    ownerId: 'u1',
    sourceId: 'n1',
    targetId: 'n1',
    edgeType: 'depends_on',
    label: 'self',
    origin: 'user',
    confirmed: true,
    updatedAt: 1,
  };

  const analysis = analyzeDependencyGraph([node], [selfEdge]);
  assert.ok(Array.isArray(analysis.cycles));
  assert.equal(analysis.cycles.length, 1);
  assert.deepEqual(analysis.directBlockers.n1, []);
});

test('validateExtractedRequirements handles empty, blank-title, invalid enum, and vague short quotes', () => {
  const emptyRes = validateExtractedRequirements('Hello client', []);
  assert.equal(emptyRes.requirements.length, 0);
  assert.equal(emptyRes.stats.verifiedQuotes, 0);

  const res = validateExtractedRequirements('Make it modern. Launch soon maybe later.', [
    { title: '   ', classification: 'confirmed', quote: 'modern' },
    { title: 'Visual style', classification: 'not-a-valid-enum', category: 'BadCategory', quote: 'Make it modern.' },
    { title: 'Future idea', classification: 'confirmed', quote: 'maybe later' },
  ]);

  // Blank title dropped
  assert.equal(res.requirements.length, 2);

  // Invalid classification & category safely defaulted
  const style = res.requirements.find((r) => r.title === 'Visual style');
  assert.ok(style);
  assert.equal(style.classification, 'unclear');
  assert.equal(style.category, 'Features');

  // Future possibility downgraded from confirmed to unclear
  const future = res.requirements.find((r) => r.title === 'Future idea');
  assert.ok(future);
  assert.equal(future.classification, 'unclear');
  assert.equal(future.needsReview, true);
});

test('scopeEngine handles blank/minimal instructions safely and ignores excluded items during replacement removal', () => {
  const existing: RequirementItem[] = [
    makeReq({ id: 'r1', title: 'Appointment booking', classification: 'confirmed' }),
    makeReq({ id: 'r2', title: 'Online payments excluded', classification: 'excluded', category: 'Constraints' }),
  ];

  const blankDiff = buildDeterministicScopeDiff({
    existingRequirements: existing,
    newRequestText: '   ',
    mode: 'additional',
  });
  assert.ok(Array.isArray(blankDiff));
  assert.equal(blankDiff.some((c) => c.changeType === 'removed'), false);

  const replDiff = buildDeterministicScopeDiff({
    existingRequirements: existing,
    newRequestText: 'We only want appointment booking.',
    mode: 'replacement',
  });
  assert.equal(replDiff.some((c) => c.originalReqId === 'r2' && c.changeType === 'removed'), false);
});

test('computeTestingProgress excludes non-confirmed requirements from coverage denominator', () => {
  const reqs: RequirementItem[] = [
    makeReq({ id: 'r-unclear', title: 'Modern style', classification: 'unclear' }),
    makeReq({ id: 'r-missing', title: 'Deadline', classification: 'missing' }),
    makeReq({ id: 'r-excl', title: 'Payments', classification: 'excluded' }),
  ];
  const stats = computeTestingProgress({ requirements: reqs, criteria: [], testCases: [] });
  assert.equal(stats.totalConfirmedRequirements, 0);
  assert.equal(stats.requirementCoveragePct, null);
  assert.equal(stats.testExecutionProgressPct, null);
  assert.equal(stats.testPassRatePct, null);
});

test('CSV export neutralizes formula injection prefixes', () => {
  // Mirrors csvCell() in src/screens/AcceptanceTestingScreen.tsx
  const csvCell = (val: unknown): string => {
    let raw = String(val ?? '');
    if (/^[=+\-@\t\r]/.test(raw)) raw = `'${raw}`;
    return `"${raw.replace(/"/g, '""')}"`;
  };
  assert.equal(csvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
  assert.equal(csvCell('+cmd|calc'), `"'+cmd|calc"`);
  assert.equal(csvCell('-100'), `"'-100"`);
  assert.equal(csvCell('@evil'), `"'@evil"`);
  assert.equal(csvCell('Normal "quoted" text'), `"Normal ""quoted"" text"`);
});
