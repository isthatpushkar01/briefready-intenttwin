import type { AcceptanceCriterionRecord, TestCaseRecord } from '../types.ts';

type Input<T> = Omit<T, 'id' | 'createdAt' | 'updatedAt'>;
export type GeneratedRow = Input<AcceptanceCriterionRecord> | Input<TestCaseRecord>;

export function rowKey(row: GeneratedRow) {
  const values = 'thenText' in row
    ? [row.givenText, row.whenText, row.thenText]
    : [row.title, row.expectedResult, ...row.steps];
  return JSON.stringify([row.reqId, ...values.map(s => s.trim().toLowerCase().replace(/\s+/g, ' '))]);
}

export function newProposals<T extends GeneratedRow>(existing: T[], proposed: T[]) {
  const seen = new Set(existing.map(rowKey));
  return proposed.filter(row => {
    const key = rowKey(row);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// Do not silently attach unknown model output to the first requirement.
export function testLink(
  test: { reqId?: unknown; criterionId?: unknown },
  confirmed: ReadonlyMap<string, { title: string }>,
  criteria: Record<string, unknown>[],
) {
  const criterion = criteria.find(c => c.id && c.id === test.criterionId);
  const reqId = String(test.reqId || criterion?.reqId || '');
  const req = confirmed.get(reqId);
  if (!req) return null;
  const criterionId = criterion?.reqId === reqId ? String(criterion.id) : '';
  return { reqId, reqTitle: req.title, criterionId };
}
