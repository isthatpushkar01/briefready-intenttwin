import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newProposals, testLink, type GeneratedRow } from '../src/lib/generatedRows.ts';

const confirmed = new Map([['a', { title: 'Booking' }], ['b', { title: 'Contact' }]]);
const criteria = [{ id: 'c1', reqId: 'b' }];
test('unrecognized references cannot default to the first requirement', () => {
  assert.equal(testLink({ reqId: 'invented' }, confirmed, criteria), null);
  assert.equal(testLink({}, confirmed, criteria), null);
  assert.deepEqual(testLink({ criterionId: 'c1' }, confirmed, criteria),
    { reqId: 'b', reqTitle: 'Contact', criterionId: 'c1' });
  assert.equal(testLink({ reqId: 'a', criterionId: 'c1' }, confirmed, criteria)?.criterionId, '');
});
test('repeated criteria are skipped without losing a different precondition', () => {
  const row = { reqId: 'a', givenText: 'Open', whenText: 'Book', thenText: 'Slot reserved' };
  const another = { ...row, givenText: 'Reopened' };
  assert.deepEqual(newProposals([row] as GeneratedRow[], [
    { ...row, thenText: ' SLOT   reserved ' }, another, another,
  ] as GeneratedRow[]), [another]);
});
test('retain distinct scenarios with the same title, deduplicate identical steps', () => {
  const row = { reqId: 'a', title: 'Check', steps: ['Submit'], expectedResult: 'Accepted' };
  const other = { ...row, steps: ['Resubmit'] };
  assert.deepEqual(newProposals([], [row, row, other] as GeneratedRow[]), [row, other]);
});
