import test from 'node:test';
import assert from 'node:assert/strict';
import { validateExtractedRequirements } from '../server/evidenceValidator.ts';
import { buildDeterministicScopeDiff, computeTestingProgress } from '../src/lib/scopeEngine.ts';
import { analyzeDependencyGraph, computeAutoLayout } from '../src/lib/dependencyGraph.ts';
import type {
  AcceptanceCriterionRecord,
  DependencyEdgeRecord,
  DependencyNodeRecord,
  RequirementItem,
  TestCaseRecord,
} from '../src/types.ts';

const GLOW_SALON_PROMPT =
  'I need a modern salon website with appointment booking, a services page, a photo gallery and a contact form. I will provide the photographs. Customers should be able to select their preferred time slot. Please launch it quickly. We do not need online payments at this stage.';

function makeReq(overrides: Partial<RequirementItem> & Pick<RequirementItem, 'id' | 'title' | 'classification'>): RequirementItem {
  return {
    category: 'Features',
    quote: '',
    evidenceContext: '',
    explanation: '',
    needsReview: false,
    ...overrides,
  };
}

test('evidenceValidator verifies verbatim quotes, offsets, and forces missing quotes empty', () => {
  const result = validateExtractedRequirements(GLOW_SALON_PROMPT, [
    {
      title: 'Appointment booking with time slot selection',
      classification: 'confirmed',
      category: 'Features',
      quote: 'Customers should be able to select their preferred time slot.',
      explanation: 'Explicit booking capability.',
    },
    {
      title: 'Booking confirmation rule',
      classification: 'missing',
      category: 'Features',
      quote: 'Instant confirmation email', // Must be stripped!
      explanation: 'Not stated by client.',
    },
    {
      title: 'Hallucinated mobile app',
      classification: 'confirmed',
      category: 'Deliverables',
      quote: 'Build native iOS and Android apps',
      explanation: 'Should be downgraded.',
    },
  ]);

  const booking = result.requirements.find((r) => r.title.startsWith('Appointment booking'));
  assert.ok(booking);
  assert.equal(booking.classification, 'confirmed');
  assert.ok(typeof booking.sourceStart === 'number' && booking.sourceStart > 0);
  assert.equal(
    GLOW_SALON_PROMPT.slice(booking.sourceStart, booking.sourceEnd),
    'Customers should be able to select their preferred time slot.'
  );

  const missing = result.requirements.find((r) => r.title === 'Booking confirmation rule');
  assert.ok(missing);
  assert.equal(missing.quote, '');
  assert.equal(missing.classification, 'missing');

  const hallucinated = result.requirements.find((r) => r.title === 'Hallucinated mobile app');
  assert.ok(hallucinated);
  assert.equal(hallucinated.classification, 'unclear');
  assert.equal(hallucinated.quote, '');
  assert.equal(hallucinated.needsReview, true);
  assert.equal(result.stats.rejectedQuotes, 1);
});

test('evidenceValidator reclassifies negated confirmed item to excluded and scans missed exclusions', () => {
  const res1 = validateExtractedRequirements(GLOW_SALON_PROMPT, [
    {
      title: 'Online payments',
      classification: 'confirmed', // Wrong AI classification
      category: 'Features',
      quote: 'We do not need online payments at this stage.',
    },
  ]);

  const pay = res1.requirements.find((r) => r.title === 'Online payments');
  assert.ok(pay);
  assert.equal(pay.classification, 'excluded');
  assert.equal(res1.stats.negationsCorrected, 1);

  const res2 = validateExtractedRequirements(GLOW_SALON_PROMPT, [
    {
      title: 'Photo gallery',
      classification: 'confirmed',
      category: 'Features',
      quote: 'a photo gallery',
    },
  ]);
  assert.ok(res2.requirements.some((r) => r.classification === 'excluded' && /online payments/i.test(r.title)));
});

test('evidenceValidator deduplicates repeated items and flags topic contradictions', () => {
  const res = validateExtractedRequirements(
    'We need online payments at checkout. We do not need online payments at this stage.',
    [
      {
        title: 'Online payments at checkout',
        classification: 'confirmed',
        category: 'Features',
        quote: 'online payments at checkout',
      },
      {
        title: 'Online payments at checkout',
        classification: 'confirmed',
        category: 'Features',
        quote: 'online payments at checkout',
      },
      {
        title: 'Online payments excluded',
        classification: 'excluded',
        category: 'Constraints',
        quote: 'We do not need online payments at this stage.',
      },
    ]
  );

  assert.equal(res.stats.duplicatesRemoved, 1);
  assert.ok(res.stats.contradictionsDetected >= 2);
  assert.ok(res.requirements.every((r) => r.needsReview === true));
});

test('scopeEngine preserves unmentioned items in additional mode and detects deposit reversal conflict', () => {
  const existing: RequirementItem[] = [
    makeReq({ id: 'req-booking', title: 'Appointment booking', classification: 'confirmed' }),
    makeReq({ id: 'req-gallery', title: 'Photo gallery', classification: 'confirmed' }),
    makeReq({ id: 'req-payments', title: 'Online payments excluded', classification: 'excluded', category: 'Constraints' }),
  ];

  const additionalChanges = buildDeterministicScopeDiff({
    existingRequirements: existing,
    newRequestText: 'Please keep the existing photo gallery and add a booking deposit using online payment.',
    mode: 'additional',
  });

  // Never marks unmentioned Appointment booking removed in additional mode
  assert.equal(
    additionalChanges.some((c) => c.originalReqId === 'req-booking' && c.changeType === 'removed'),
    false
  );

  // Detects conflict reversing excluded payments
  const conflict = additionalChanges.find((c) => c.changeType === 'conflict');
  assert.ok(conflict, 'Expected conflict when adding online payment deposit after prior exclusion');
  assert.equal(conflict.originalReqId, 'req-payments');
  assert.equal(conflict.impactLevel, 'High');
});

test('scopeEngine detects omitted items in replacement mode and explicit removal in additional mode', () => {
  const existing: RequirementItem[] = [
    makeReq({ id: 'req-booking', title: 'Appointment booking', classification: 'confirmed' }),
    makeReq({ id: 'req-gallery', title: 'Photo gallery', classification: 'confirmed' }),
    makeReq({ id: 'req-form', title: 'Contact form', classification: 'confirmed' }),
  ];

  const repl = buildDeterministicScopeDiff({
    existingRequirements: existing,
    newRequestText: 'We only want appointment booking.',
    mode: 'replacement',
  });
  assert.ok(repl.some((c) => c.originalReqId === 'req-gallery' && c.changeType === 'removed'));
  assert.ok(repl.some((c) => c.originalReqId === 'req-form' && c.changeType === 'removed'));

  const explicitRm = buildDeterministicScopeDiff({
    existingRequirements: existing,
    newRequestText: 'Please drop the photo gallery from this phase.',
    mode: 'additional',
  });
  assert.ok(explicitRm.some((c) => c.originalReqId === 'req-gallery' && c.changeType === 'removed'));
});

test('computeTestingProgress returns null on zero denominators and computes exact metrics otherwise', () => {
  const empty = computeTestingProgress({ requirements: [], criteria: [], testCases: [] });
  assert.equal(empty.requirementCoveragePct, null);
  assert.equal(empty.testExecutionProgressPct, null);
  assert.equal(empty.testPassRatePct, null);

  const reqs: RequirementItem[] = [
    makeReq({ id: 'r1', title: 'Booking', classification: 'confirmed' }),
    makeReq({ id: 'r2', title: 'Gallery', classification: 'confirmed' }),
    makeReq({ id: 'r3', title: 'Launch', classification: 'unclear' }),
  ];

  const criteria: AcceptanceCriterionRecord[] = [
    {
      id: 'c1',
      projectId: 'p1',
      ownerId: 'u1',
      reqId: 'r1',
      reqTitle: 'Booking',
      givenText: 'User visits booking page',
      whenText: 'User picks a free time slot',
      thenText: 'Slot is selected',
      evidenceQuote: 'select their preferred time slot',
      approvalStatus: 'approved',
      verificationStatus: 'unverified',
      assumptionsRequiringApproval: '',
      source: 'ai',
      needsReview: false,
      createdAt: 1,
      updatedAt: 1,
    },
  ];

  const tests: TestCaseRecord[] = [
    {
      id: 't1',
      projectId: 'p1',
      ownerId: 'u1',
      reqId: 'r1',
      reqTitle: 'Booking',
      criterionId: 'c1',
      title: 'Select valid slot',
      testType: 'functional',
      preconditions: '',
      steps: ['Open booking', 'Pick slot'],
      expectedResult: 'Selected',
      actualResult: '',
      priority: 'high',
      status: 'Passed',
      testerNotes: '',
      needsReview: false,
      source: 'ai',
      createdAt: 1,
      updatedAt: 1,
    },
    {
      id: 't2',
      projectId: 'p1',
      ownerId: 'u1',
      reqId: 'r1',
      reqTitle: 'Booking',
      criterionId: 'c1',
      title: 'Reject past slot',
      testType: 'negative',
      preconditions: '',
      steps: ['Pick past slot'],
      expectedResult: 'Blocked',
      actualResult: '',
      priority: 'medium',
      status: 'Failed',
      testerNotes: '',
      needsReview: false,
      source: 'ai',
      createdAt: 1,
      updatedAt: 1,
    },
    {
      id: 't3',
      projectId: 'p1',
      ownerId: 'u1',
      reqId: 'r2',
      reqTitle: 'Gallery',
      criterionId: '',
      title: 'Gallery loads',
      testType: 'functional',
      preconditions: '',
      steps: ['Open gallery'],
      expectedResult: 'Images shown',
      actualResult: '',
      priority: 'medium',
      status: 'Not Run',
      testerNotes: '',
      needsReview: false,
      source: 'user',
      createdAt: 1,
      updatedAt: 1,
    },
    {
      id: 't4',
      projectId: 'p1',
      ownerId: 'u1',
      reqId: 'r2',
      reqTitle: 'Gallery',
      criterionId: '',
      title: 'Blocked by assets',
      testType: 'boundary',
      preconditions: '',
      steps: ['Check photo size'],
      expectedResult: 'Fast load',
      actualResult: '',
      priority: 'low',
      status: 'Blocked',
      testerNotes: '',
      needsReview: false,
      source: 'user',
      createdAt: 1,
      updatedAt: 1,
    },
  ];

  const stats = computeTestingProgress({ requirements: reqs, criteria, testCases: tests });
  assert.equal(stats.totalConfirmedRequirements, 2);
  assert.equal(stats.requirementsWithApprovedCriteria, 1);
  assert.equal(stats.requirementCoveragePct, 50); // 1/2
  assert.equal(stats.testExecutionProgressPct, 50); // (1+1)/4
  assert.equal(stats.testPassRatePct, 50); // 1/(1+1)
  assert.equal(stats.notRunCount, 1);
  assert.equal(stats.blockedCount, 1);
});

test('dependencyGraph detects direct/indirect blockers, cycles, and isolates unconfirmed AI edges', () => {
  const mkNode = (id: string, status: DependencyNodeRecord['status'], nodeType: DependencyNodeRecord['nodeType'] = 'requirement'): DependencyNodeRecord => ({
    id,
    projectId: 'p1',
    ownerId: 'u1',
    refId: id,
    label: id,
    description: '',
    nodeType,
    status,
    quote: '',
    clarificationQuestion: '',
    x: 0,
    y: 0,
    source: 'project',
    updatedAt: 1,
  });

  const mkEdge = (
    id: string,
    sourceId: string,
    targetId: string,
    edgeType: DependencyEdgeRecord['edgeType'],
    origin: DependencyEdgeRecord['origin'] = 'deterministic',
    confirmed = true
  ): DependencyEdgeRecord => ({
    id,
    projectId: 'p1',
    ownerId: 'u1',
    sourceId,
    targetId,
    edgeType,
    label: edgeType,
    origin,
    confirmed,
    updatedAt: 1,
  });

  const nodes = [
    mkNode('launch', 'confirmed', 'project'),
    mkNode('booking', 'confirmed'),
    mkNode('deposit', 'missing', 'missing_info'),
    mkNode('gallery', 'confirmed'),
    mkNode('photos', 'unclear'),
    mkNode('cycleA', 'confirmed'),
    mkNode('cycleB', 'confirmed'),
  ];

  const edges = [
    mkEdge('e1', 'launch', 'booking', 'depends_on'),
    mkEdge('e2', 'booking', 'deposit', 'depends_on'),
    // Unconfirmed AI-suggested edge must NOT block gallery directly!
    mkEdge('e3', 'gallery', 'photos', 'depends_on', 'ai-suggested', false),
    // Cycle between cycleA and cycleB
    mkEdge('e4', 'cycleA', 'cycleB', 'depends_on'),
    mkEdge('e5', 'cycleB', 'cycleA', 'depends_on'),
  ];

  const analysis = analyzeDependencyGraph(nodes, edges);

  // Direct blocker on booking
  assert.deepEqual(analysis.directBlockers.booking, ['deposit']);
  // Indirect blocker on launch
  assert.deepEqual(analysis.directBlockers.launch, []);
  assert.deepEqual(analysis.indirectBlockers.launch, ['deposit']);
  // Unconfirmed AI edge isolated in possibleBlockers only
  assert.equal(analysis.blockedNodeIds.includes('gallery'), false);
  assert.deepEqual(analysis.possibleBlockers.gallery, ['photos']);
  // Cycle detected cleanly without infinite loop
  assert.equal(analysis.cycles.length, 1);

  // Layout positions never overlap
  const laidOut = computeAutoLayout(nodes, edges);
  const coords = new Set(laidOut.map((n) => `${n.x},${n.y}`));
  assert.equal(coords.size, laidOut.length);
});
