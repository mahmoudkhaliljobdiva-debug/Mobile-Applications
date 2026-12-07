import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePages, remainingPages, isCompleteReorder, safeFileName } from '../src/lib/pages.ts';

test('range and ordering', () => assert.deepEqual(parsePages('3,1-2,5', 5), [2,0,1,4]));
test('remove selected pages', () => assert.deepEqual(remainingPages([0, 2], 4), [1,3]));
test('reorder requires all pages', () => {
  assert.equal(isCompleteReorder([2,0,1], 3), true);
  assert.equal(isCompleteReorder([0,2], 3), false);
});
test('invalid ranges rejected', () => {
  for (const value of ['0', '6', '2-1', '2,2', '1-x', '']) {
    assert.throws(() => parsePages(value, 5));
  }
});
test('sanitizes filenames', () => assert.equal(safeFileName('My PDF <> 2026'), 'My-PDF-2026'));
