import type {
  RequirementCategory,
  RequirementItem,
  ScopeChangeItem,
  ScopeComparisonMode,
  TestingProgressMetrics,
  AcceptanceCriterionRecord,
  TestCaseRecord,
} from '../types';

export function normalizeRequirementText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(the|a|an|should|must|will|can|able|to|of|for|and|or|in|on|with|by|at|be|is|are|our|their|clients|customers|visitors|users)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenOverlapSimilarity(a: string, b: string): number {
  const tokA = new Set(normalizeRequirementText(a).split(' ').filter((w) => w.length > 2));
  const tokB = new Set(normalizeRequirementText(b).split(' ').filter((w) => w.length > 2));
  if (tokA.size === 0 || tokB.size === 0) return 0;
  let common = 0;
  for (const t of tokA) if (tokB.has(t)) common += 1;
  return common / Math.max(tokA.size, tokB.size);
}

/**
 * Deterministic scope comparison baseline (used directly and as post-processing
 * safety check alongside Gemini semantic comparison).
 *
 * CRITICAL: In `additional` mode, unmentioned existing requirements are NEVER marked removed.
 */
export function buildDeterministicScopeDiff(params: {
  existingRequirements: RequirementItem[];
  newRequestText: string;
  mode: ScopeComparisonMode;
}): ScopeChangeItem[] {
  const text = params.newRequestText.trim();
  const sentences = text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6);

  const changes: ScopeChangeItem[] = [];
  const matchedExistingIds = new Set<string>();
  const lowerAll = text.toLowerCase();

  // Detect explicit removal instructions even in additional mode
  const explicitRemoveRe = /\b(remove|drop|cancel|no longer need|don't want|do not want|skip)\s+([^.,;!\n]{3,80})/gi;
  let rmMatch: RegExpExecArray | null;
  while ((rmMatch = explicitRemoveRe.exec(text)) !== null) {
    const targetPhrase = rmMatch[2].trim();
    for (const existing of params.existingRequirements) {
      if (tokenOverlapSimilarity(existing.title, targetPhrase) >= 0.4 && !matchedExistingIds.has(existing.id)) {
        matchedExistingIds.add(existing.id);
        changes.push({
          id: `chg-rm-${existing.id}`.slice(0, 120),
          originalReqId: existing.id,
          originalTitle: existing.title,
          updatedTitle: existing.title,
          originalClassification: existing.classification,
          proposedClassification: 'excluded',
          category: existing.category,
          changeType: 'removed',
          evidenceQuote: rmMatch[0].trim().slice(0, 240),
          affectedDeliverables: [existing.title],
          relatedRequirements: [],
          implementationImpact: 'Remove from active deliverables and archive associated acceptance criteria.',
          dependencies: [],
          risks: ['Confirm whether any already-started work or linked features depend on this item.'],
          suggestedQuestion: `Confirm that "${existing.title}" should be excluded from the current project scope?`,
          impactLevel: 'Medium',
          impactReasoning: 'Explicit removal alters deliverables and linked testing scope.',
          decision: 'pending',
          source: 'deterministic',
        });
      }
    }
  }

  // Evaluate each sentence in the new client instruction
  sentences.forEach((sentence, idx) => {
    const sLower = sentence.toLowerCase();

    // Check if sentence directly reverses an excluded payment/deposit requirement
    const mentionsPaymentDeposit = /\b(pay|payment|deposit|checkout|stripe|razorpay|billing)\b/i.test(sentence);
    const negatedSentence = /\b(do not|don't|no longer|not needed|without|remove)\b/i.test(sentence);

    if (mentionsPaymentDeposit && !negatedSentence) {
      const excludedPayment = params.existingRequirements.find(
        (r) => r.classification === 'excluded' && /payment|deposit|checkout|billing/i.test(r.title)
      );
      if (excludedPayment && !matchedExistingIds.has(excludedPayment.id)) {
        matchedExistingIds.add(excludedPayment.id);
        changes.push({
          id: `chg-conflict-${excludedPayment.id}`.slice(0, 120),
          originalReqId: excludedPayment.id,
          originalTitle: excludedPayment.title,
          updatedTitle: sentence.slice(0, 140),
          originalClassification: 'excluded',
          proposedClassification: 'confirmed',
          category: 'Features' as RequirementCategory,
          changeType: 'conflict',
          evidenceQuote: sentence.slice(0, 240),
          affectedDeliverables: [excludedPayment.title, 'Payment & Deposit Configuration'],
          relatedRequirements: params.existingRequirements
            .filter((r) => /book|appointment|checkout|order/i.test(r.title))
            .map((r) => r.title)
            .slice(0, 4),
          implementationImpact:
            'Reverses a previous explicit exclusion. Introduces payment gateway integration, deposit amount rules, refund policy, and failure-handling requirements.',
          dependencies: ['Payment provider selection', 'Deposit amount / percentage', 'Refund & cancellation policy'],
          risks: ['Scope increases significantly until payment rules and compliance expectations are confirmed.'],
          suggestedQuestion: 'Which payment provider should handle booking deposits, what is the deposit amount, and what is the refund rule for cancellations?',
          impactLevel: 'High',
          impactReasoning: 'Reversing an explicit exclusion to add online payments creates new security, integration, and policy dependencies.',
          decision: 'pending',
          source: 'deterministic',
        });
        return;
      }
    }

    // Check similarity against existing requirements
    let bestMatch: { req: RequirementItem; score: number } | null = null;
    for (const r of params.existingRequirements) {
      if (matchedExistingIds.has(r.id)) continue;
      const score = tokenOverlapSimilarity(r.title, sentence);
      if (!bestMatch || score > bestMatch.score) {
        bestMatch = { req: r, score };
      }
    }

    if (bestMatch && bestMatch.score >= 0.55) {
      matchedExistingIds.add(bestMatch.req.id);
      const isKeepUnchanged = /\b(keep|retain|unchanged|same|existing)\b/i.test(sLower);
      changes.push({
        id: `chg-match-${idx}-${bestMatch.req.id}`.slice(0, 120),
        originalReqId: bestMatch.req.id,
        originalTitle: bestMatch.req.title,
        updatedTitle: sentence.slice(0, 140),
        originalClassification: bestMatch.req.classification,
        proposedClassification: bestMatch.req.classification,
        category: bestMatch.req.category,
        changeType: isKeepUnchanged || bestMatch.score >= 0.8 ? 'unchanged' : 'modified',
        evidenceQuote: sentence.slice(0, 240),
        affectedDeliverables: isKeepUnchanged ? [] : [bestMatch.req.title],
        relatedRequirements: [],
        implementationImpact: isKeepUnchanged
          ? 'Existing requirement explicitly preserved with no scope change.'
          : 'Wording or behavior updated — review linked acceptance criteria and test cases.',
        dependencies: [],
        risks: isKeepUnchanged ? [] : ['Verify whether downstream components depend on the original rule.'],
        suggestedQuestion: isKeepUnchanged ? '' : `Does this update replace "${bestMatch.req.title}" completely?`,
        impactLevel: isKeepUnchanged ? 'Low' : 'Medium',
        impactReasoning: isKeepUnchanged
          ? 'Explicitly retained requirement.'
          : 'Modified requirement wording or scope condition.',
        decision: isKeepUnchanged ? 'accepted' : 'pending',
        source: 'deterministic',
      });
    } else if (!negatedSentence && sentence.length >= 12) {
      const isKeepHint = /\b(keep the existing|unchanged)\b/i.test(sLower);
      if (isKeepHint) return;
      changes.push({
        id: `chg-add-${idx}`.slice(0, 120),
        originalTitle: '',
        updatedTitle: sentence.slice(0, 140),
        proposedClassification: 'confirmed',
        category: mentionsPaymentDeposit ? 'Features' : 'Deliverables',
        changeType: 'added',
        evidenceQuote: sentence.slice(0, 240),
        affectedDeliverables: [sentence.slice(0, 80)],
        relatedRequirements: [],
        implementationImpact: 'New scope item requested beyond the previously approved brief.',
        dependencies: mentionsPaymentDeposit ? ['Payment provider choice', 'Refund policy'] : [],
        risks: ['Additional scope requires explicit confirmation and updated acceptance criteria.'],
        suggestedQuestion: 'Should this new requirement be included in the current release?',
        impactLevel: mentionsPaymentDeposit ? 'High' : 'Requires assessment',
        impactReasoning: 'New requirement not matched to an existing approved item.',
        decision: 'pending',
        source: 'deterministic',
      });
    }
  });

  // In full replacement mode only, unmentioned existing non-excluded items are flagged as removed
  if (params.mode === 'replacement') {
    for (const existing of params.existingRequirements) {
      if (matchedExistingIds.has(existing.id) || existing.classification === 'excluded') continue;
      if (tokenOverlapSimilarity(existing.title, lowerAll) < 0.25) {
        changes.push({
          id: `chg-repl-rm-${existing.id}`.slice(0, 120),
          originalReqId: existing.id,
          originalTitle: existing.title,
          updatedTitle: existing.title,
          originalClassification: existing.classification,
          proposedClassification: 'excluded',
          category: existing.category,
          changeType: 'removed',
          evidenceQuote: '',
          affectedDeliverables: [existing.title],
          relatedRequirements: [],
          implementationImpact: 'Omitted from the replacement brief — confirm intentional removal.',
          dependencies: [],
          risks: ['Omitting this item from a replacement brief will archive it from active scope if accepted.'],
          suggestedQuestion: `Confirm that "${existing.title}" is intentionally removed in the replacement brief?`,
          impactLevel: 'Medium',
          impactReasoning: 'Item absent from full replacement brief.',
          decision: 'pending',
          source: 'deterministic',
        });
      }
    }
  }

  return changes;
}

/**
 * Exact Round 3 Acceptance & Testing progress calculations.
 * Returns `null` when denominator is 0 — never fakes 100%.
 */
export function computeTestingProgress(params: {
  requirements: RequirementItem[];
  criteria: AcceptanceCriterionRecord[];
  testCases: TestCaseRecord[];
}): TestingProgressMetrics {
  const confirmedReqs = params.requirements.filter((r) => r.classification === 'confirmed');
  const totalConfirmedRequirements = confirmedReqs.length;
  const approvedCriteria = params.criteria.filter((c) => c.approvalStatus === 'approved');
  const approvedReqIds = new Set(approvedCriteria.map((c) => c.reqId));
  const requirementsWithApprovedCriteria = confirmedReqs.filter((r) => approvedReqIds.has(r.id)).length;

  const totalTestCases = params.testCases.length;
  const passedCount = params.testCases.filter((t) => t.status === 'Passed').length;
  const failedCount = params.testCases.filter((t) => t.status === 'Failed').length;
  const blockedCount = params.testCases.filter((t) => t.status === 'Blocked').length;
  const needsReviewCount = params.testCases.filter((t) => t.status === 'Needs Review' || t.needsReview).length;
  const notRunCount = params.testCases.filter((t) => t.status === 'Not Run').length;

  const executed = passedCount + failedCount;

  return {
    totalConfirmedRequirements,
    approvedCriteriaCount: approvedCriteria.length,
    requirementsWithApprovedCriteria,
    totalTestCases,
    passedCount,
    failedCount,
    blockedCount,
    needsReviewCount,
    notRunCount,
    requirementCoveragePct:
      totalConfirmedRequirements > 0
        ? Math.round((requirementsWithApprovedCriteria / totalConfirmedRequirements) * 100)
        : null,
    testExecutionProgressPct:
      totalTestCases > 0 ? Math.round((executed / totalTestCases) * 100) : null,
    testPassRatePct: executed > 0 ? Math.round((passedCount / executed) * 100) : null,
  };
}
