import type { AcceptanceCriterionRecord, RequirementItem } from '../types.ts';

export function demoMessage(e: unknown) {
  const code = String((e as { code?: string })?.code || '') + ' ' + String(e);
  if (/admin-restricted-operation|operation-not-allowed/.test(code))
    return 'Demo sign-in is disabled. Enable Anonymous in Firebase Authentication → Sign-in method, or use email or Google.';
  if (/network|offline|unavailable|timeout/i.test(code))
    return 'Connection interrupted. Check your network and retry the demo.';
  if (/permission|denied/i.test(code))
    return 'Workspace access denied. Check the deployed Firestore rules and retry.';
  return 'Could not open the demo. Retry or use your own account.';
}

export function proposal(title: string, raw: string) {
  const answer = raw.trim();
  if (
    !answer ||
    answer.length > 1000 ||
    !/[\p{L}\p{N}]/u.test(answer) ||
    /^(tbd|unknown|n\/a|to be confirmed|not sure|skip|i don.t know)[.!]?$/i.test(answer)
  )
    throw Error('Enter a specific decision before confirming.');
  const text = title + ' — ' + answer;
  if (text.length > 240) throw Error('Shorten the answer so the proposed requirement fits 240 characters.');
  return { answer, text };
}

export function editedCriterion(c: AcceptanceCriterionRecord) {
  if (![c.title, c.givenText, c.whenText, c.thenText, c.reqId].every((v) => v?.trim()))
    throw Error('Enter the title, requirement and all three conditions.');
  return {
    ...c,
    approvalStatus: 'proposed' as const,
    verificationStatus: 'unverified' as const,
    needsReview: true,
  };
}

export function assertGraph(
  nodes: { id: string }[],
  edges: { id: string; sourceId: string; targetId: string }[],
  extra = 0,
) {
  const ids = new Set(nodes.map((n) => n.id));
  if (nodes.length + edges.length + extra > 450)
    throw Error('Graph exceeds the atomic save limit. Nothing was changed.');
  if (
    ids.size !== nodes.length ||
    new Set(edges.map((e) => e.id)).size !== edges.length ||
    edges.some((e) => !ids.has(e.sourceId) || !ids.has(e.targetId))
  )
    throw Error('Duplicate or missing graph reference.');
}

export function checkVersion(
  current: number,
  expected: number,
  base: RequirementItem[],
  next: RequirementItem[],
  restore = false,
) {
  if (current !== expected) throw Error('Version conflict. Reload before approving again.');
  const ids = new Set(next.map((r) => r.id));
  if (
    !next.length ||
    next.length > 120 ||
    ids.size !== next.length ||
    (!restore && base.some((r) => !ids.has(r.id)))
  )
    throw Error('Incomplete, duplicate or oversized scope. No changes saved.');
}
